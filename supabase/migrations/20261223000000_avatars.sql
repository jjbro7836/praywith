-- PrayWith 6번: 프로필 사진
-- 5번 SQL을 실행한 상태에서 SQL Editor 에 붙여넣고 Run 하면 됩니다. 여러 번 실행해도 안전합니다.

-- 1) 프로필에 사진 주소
alter table public.profiles
  add column if not exists avatar_url text check (char_length(avatar_url) <= 500);

-- 2) 사진 저장 공간: 'avatars' (누구나 볼 수 있고, 파일은 '내 id/avatar.jpg' 에만 올릴 수 있음)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "avatars: insert own" on storage.objects;
create policy "avatars: insert own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "avatars: update own" on storage.objects;
create policy "avatars: update own" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

drop policy if exists "avatars: delete own" on storage.objects;
create policy "avatars: delete own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- 덮어쓰기(upsert)할 때 기존 파일을 읽을 수 있어야 함
drop policy if exists "avatars: read" on storage.objects;
create policy "avatars: read" on storage.objects
  for select to authenticated
  using (bucket_id = 'avatars');

-- 3) 사진 주소를 피드·한마디·연결·추천에도 함께 (익명 글은 사진도 숨김)
drop view if exists public.prayer_feed;
create view public.prayer_feed
with (security_invoker = true)
as
select
  r.id,
  r.content,
  r.language,
  r.is_anonymous,
  r.created_at,
  r.edited_at,
  r.answered_at,
  r.author_id = (select auth.uid()) as is_mine,
  case when r.is_anonymous then null else p.display_name end as author_name,
  (select count(*) from public.prayers x where x.request_id = r.id)::int as prayer_count,
  (select count(*) from public.prayers x where x.request_id = r.id and x.message is not null)::int as message_count,
  exists (select 1 from public.prayers x where x.request_id = r.id and x.user_id = (select auth.uid())) as prayed_by_me,
  (select x.message from public.prayers x where x.request_id = r.id and x.user_id = (select auth.uid())) as my_message,
  (select x.created_at from public.prayers x where x.request_id = r.id and x.user_id = (select auth.uid())) as my_prayed_at,
  (select count(*) from public.prayer_updates u where u.request_id = r.id)::int as update_count,
  (select max(u.created_at) from public.prayer_updates u where u.request_id = r.id) as last_update_at,
  r.visibility,
  r.group_id,
  g.name as group_name,
  case when r.is_anonymous then null else r.author_id end as author_id,
  case when r.is_anonymous then null else p.avatar_url end as author_avatar_url
from public.prayer_requests r
left join public.profiles p on p.id = r.author_id
left join public.groups g on g.id = r.group_id;

create or replace view public.prayer_messages
with (security_invoker = true)
as
select
  x.request_id,
  x.user_id,
  x.message,
  x.created_at,
  x.updated_at,
  x.user_id = (select auth.uid()) as is_mine,
  p.display_name as author_name,
  p.avatar_url as author_avatar_url
from public.prayers x
left join public.profiles p on p.id = x.user_id
where x.message is not null;

create or replace view public.my_connections
with (security_invoker = true)
as
select
  case when c.requester_id = (select auth.uid()) then c.addressee_id else c.requester_id end as user_id,
  p.display_name,
  p.bio,
  c.status,
  case
    when c.status = 'accepted' then 'connected'
    when c.requester_id = (select auth.uid()) then 'sent'
    else 'received'
  end as state,
  c.created_at,
  c.responded_at,
  p.avatar_url
from public.connections c
join public.profiles p
  on p.id = case when c.requester_id = (select auth.uid()) then c.addressee_id else c.requester_id end
where c.requester_id = (select auth.uid()) or c.addressee_id = (select auth.uid());

drop function if exists public.suggest_people();
create function public.suggest_people()
returns table (
  user_id uuid,
  display_name text,
  bio text,
  church_name text,
  department text,
  overlap_start int,
  overlap_end int,
  same_department boolean,
  avatar_url text
)
language sql
stable
security definer
set search_path = ''
as $$
  with me as (select (select auth.uid()) as id),
  pairs as (
    select
      o.user_id,
      c.name as church_name,
      o.department,
      greatest(mine.start_year, o.start_year) as overlap_start,
      least(coalesce(mine.end_year, extract(year from now())::int),
            coalesce(o.end_year, extract(year from now())::int)) as overlap_end,
      coalesce(nullif(btrim(lower(mine.department)), '') = nullif(btrim(lower(o.department)), ''), false) as same_department
    from public.church_memberships mine
    join me on mine.user_id = me.id
    join public.church_memberships o on o.church_id = mine.church_id and o.user_id <> me.id
    join public.churches c on c.id = o.church_id
    where mine.visibility = 'public' and o.visibility = 'public'
  ),
  best as (
    select distinct on (p.user_id) p.*
    from pairs p
    where p.overlap_start <= p.overlap_end
    order by p.user_id, p.same_department desc, (p.overlap_end - p.overlap_start) desc
  )
  select b.user_id, pr.display_name, pr.bio, b.church_name, b.department,
    b.overlap_start, b.overlap_end, b.same_department, pr.avatar_url
  from best b
  join public.profiles pr on pr.id = b.user_id
  where nullif(btrim(pr.display_name), '') is not null
    and not exists (
      select 1 from public.connections c, me
      where (c.requester_id = me.id and c.addressee_id = b.user_id)
         or (c.addressee_id = me.id and c.requester_id = b.user_id)
    )
  order by b.same_department desc, (b.overlap_end - b.overlap_start) desc, pr.display_name
  limit 50;
$$;

-- 4) 사용 권한
grant select on public.prayer_feed to authenticated;
grant select on public.prayer_messages to authenticated;
grant select on public.my_connections to authenticated;
revoke execute on function public.suggest_people() from public, anon;
grant execute on function public.suggest_people() to authenticated;
