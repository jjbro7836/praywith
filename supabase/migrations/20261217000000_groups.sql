-- PrayWith 3주차: 그룹, 초대 코드, 그룹 공개 기도제목
-- 1·2주차 SQL을 실행한 상태에서 Supabase 대시보드 > SQL Editor 에 통째로 붙여넣고 Run 하면 됩니다.
-- 여러 번 실행해도 안전합니다.

-- 1) 그룹 (셀, 목장, 청년부 등)
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 50),
  -- 카톡으로 보내는 초대 코드. 헷갈리는 글자(0/O, 1/I/L)는 뺌
  invite_code text not null unique,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);

create index if not exists group_members_user_idx on public.group_members (user_id);

-- 내가 그 그룹 멤버인지 (보안 규칙 안에서 쓰는 도우미. 규칙끼리 서로 부르며 무한반복하지 않게 security definer)
create or replace function public.is_group_member(gid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.group_members m
    where m.group_id = gid and m.user_id = (select auth.uid())
  );
$$;

-- 초대 코드 만들기 (6자리)
create or replace function public.new_invite_code()
returns text
language plpgsql
set search_path = ''
as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  code text;
begin
  loop
    code := '';
    for i in 1..6 loop
      code := code || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    exit when not exists (select 1 from public.groups g where g.invite_code = code);
  end loop;
  return code;
end;
$$;

-- 그룹 만들기: 그룹을 만들고 나를 방장으로 넣음
create or replace function public.create_group(group_name text)
returns public.groups
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  g public.groups;
begin
  if uid is null then
    raise exception 'not signed in';
  end if;
  insert into public.groups (name, invite_code, created_by)
  values (btrim(group_name), public.new_invite_code(), uid)
  returning * into g;
  insert into public.group_members (group_id, user_id, role) values (g.id, uid, 'owner');
  return g;
end;
$$;

-- 초대 코드로 참여: 아직 멤버가 아니면 그룹을 볼 수 없으므로 이 함수로만 참여
create or replace function public.join_group(code text)
returns public.groups
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  g public.groups;
begin
  if uid is null then
    raise exception 'not signed in';
  end if;
  select * into g from public.groups where invite_code = upper(btrim(code));
  if g.id is null then
    raise exception 'invalid invite code' using errcode = 'P0002';
  end if;
  insert into public.group_members (group_id, user_id) values (g.id, uid)
  on conflict do nothing;
  return g;
end;
$$;

alter table public.groups enable row level security;
alter table public.group_members enable row level security;

drop policy if exists "groups: read as member" on public.groups;
create policy "groups: read as member" on public.groups
  for select to authenticated using (public.is_group_member(id));

drop policy if exists "groups: update by owner" on public.groups;
create policy "groups: update by owner" on public.groups
  for update to authenticated
  using (exists (
    select 1 from public.group_members m
    where m.group_id = id and m.user_id = (select auth.uid()) and m.role = 'owner'
  ));

drop policy if exists "members: read same group" on public.group_members;
create policy "members: read same group" on public.group_members
  for select to authenticated using (public.is_group_member(group_id));

-- 나가기: 내 멤버십만 지울 수 있음
drop policy if exists "members: leave" on public.group_members;
create policy "members: leave" on public.group_members
  for delete to authenticated using (user_id = (select auth.uid()));

-- 2) 기도제목 공개 범위에 '그룹' 추가
alter table public.prayer_requests add column if not exists group_id uuid
  references public.groups (id) on delete cascade;

alter table public.prayer_requests drop constraint if exists prayer_requests_visibility_check;
alter table public.prayer_requests add constraint prayer_requests_visibility_check
  check (visibility in ('public', 'group'));

alter table public.prayer_requests drop constraint if exists prayer_requests_group_matches;
alter table public.prayer_requests add constraint prayer_requests_group_matches
  check ((visibility = 'group') = (group_id is not null));

create index if not exists prayer_requests_group_idx on public.prayer_requests (group_id, created_at desc);

drop policy if exists "requests: read public" on public.prayer_requests;
drop policy if exists "requests: read visible" on public.prayer_requests;
create policy "requests: read visible" on public.prayer_requests
  for select to authenticated
  using (
    visibility = 'public'
    or author_id = (select auth.uid())
    or (visibility = 'group' and public.is_group_member(group_id))
  );

-- 그룹에 올릴 때는 그 그룹 멤버여야 함
drop policy if exists "requests: insert own" on public.prayer_requests;
create policy "requests: insert own" on public.prayer_requests
  for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and (group_id is null or public.is_group_member(group_id))
  );

drop policy if exists "requests: update own" on public.prayer_requests;
create policy "requests: update own" on public.prayer_requests
  for update to authenticated
  using (author_id = (select auth.uid()))
  with check (
    author_id = (select auth.uid())
    and (group_id is null or public.is_group_member(group_id))
  );

-- 3) 피드 뷰에 그룹 정보 추가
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
  g.name as group_name
from public.prayer_requests r
left join public.profiles p on p.id = r.author_id
left join public.groups g on g.id = r.group_id;

-- 4) 내 그룹 목록 뷰 (멤버 수 포함)
create or replace view public.my_groups
with (security_invoker = true)
as
select
  g.id,
  g.name,
  g.invite_code,
  g.created_at,
  m.role,
  (select count(*) from public.group_members x where x.group_id = g.id)::int as member_count
from public.groups g
join public.group_members m on m.group_id = g.id and m.user_id = (select auth.uid());

-- 5) 사용 권한
grant select, update on public.groups to authenticated;
grant select, delete on public.group_members to authenticated;
grant select on public.prayer_feed to authenticated;
grant select on public.my_groups to authenticated;
revoke execute on function public.create_group(text) from public, anon;
revoke execute on function public.join_group(text) from public, anon;
grant execute on function public.create_group(text) to authenticated;
grant execute on function public.join_group(text) to authenticated;
grant execute on function public.is_group_member(uuid) to authenticated;
