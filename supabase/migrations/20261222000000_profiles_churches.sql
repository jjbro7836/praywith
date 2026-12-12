-- PrayWith 5번: 프로필 소개, 교회·선교회 이력, 같은 시기 함께한 사람 추천, 연결하기
-- 1~4번 SQL을 실행한 상태에서 SQL Editor 에 붙여넣고 Run 하면 됩니다. 여러 번 실행해도 안전합니다.

-- 1) 프로필에 한 줄 소개
alter table public.profiles
  add column if not exists bio text check (char_length(bio) <= 300);

-- 2) 교회·선교회 목록 (사용자들이 함께 만들어 가는 목록)
--    같은 곳을 여러 번 등록하지 않도록 "띄어쓰기 뺀 이름 + 지역"이 같으면 막음
create table if not exists public.churches (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  region text not null default '' check (char_length(region) <= 40),   -- 예: 서울 서초구, Los Angeles
  kind text not null default 'church' check (kind in ('church', 'mission', 'campus', 'other')),
  country_code text check (country_code ~ '^[A-Z]{2}$'),
  search_key text generated always as (lower(regexp_replace(name, '\s', '', 'g'))) stored,
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create unique index if not exists churches_name_region_uq
  on public.churches (search_key, lower(regexp_replace(region, '\s', '', 'g')));

-- 3) 내 교회 이력 (예: 사랑의교회 청년부, 2012~2016)
--    visibility: public = 누구나 보고 같은 시기 사람 추천에도 쓰임
--                connections = 연결된 사람만 보임, 추천에는 안 쓰임
--                private = 나만 보임
create table if not exists public.church_memberships (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  church_id uuid not null references public.churches (id) on delete cascade,
  department text check (char_length(department) <= 40),
  start_year int not null check (start_year between 1900 and 2100),
  end_year int check (end_year between 1900 and 2100),                 -- 비어 있으면 지금도 다니는 중
  visibility text not null default 'public' check (visibility in ('public', 'connections', 'private')),
  created_at timestamptz not null default now(),
  check (end_year is null or end_year >= start_year)
);

create index if not exists church_memberships_church_idx on public.church_memberships (church_id);
create index if not exists church_memberships_user_idx on public.church_memberships (user_id);

-- 4) 연결 (서로 수락해야 연결됨)
create table if not exists public.connections (
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  primary key (requester_id, addressee_id),
  check (requester_id <> addressee_id)
);

-- 두 사람 사이에는 연결이 하나만
create unique index if not exists connections_pair_uq
  on public.connections (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index if not exists connections_addressee_idx on public.connections (addressee_id);

-- 나와 연결된 사람인지
create or replace function public.is_connected(other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.connections c
    where c.status = 'accepted'
      and ((c.requester_id = (select auth.uid()) and c.addressee_id = other)
        or (c.addressee_id = (select auth.uid()) and c.requester_id = other))
  );
$$;

-- 5) 보안 규칙
alter table public.churches enable row level security;
alter table public.church_memberships enable row level security;
alter table public.connections enable row level security;

drop policy if exists "churches: read all" on public.churches;
create policy "churches: read all" on public.churches
  for select to authenticated using (true);

drop policy if exists "churches: insert" on public.churches;
create policy "churches: insert" on public.churches
  for insert to authenticated with check (created_by = (select auth.uid()));

drop policy if exists "memberships: read visible" on public.church_memberships;
create policy "memberships: read visible" on public.church_memberships
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or visibility = 'public'
    or (visibility = 'connections' and public.is_connected(user_id))
  );

drop policy if exists "memberships: insert own" on public.church_memberships;
create policy "memberships: insert own" on public.church_memberships
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "memberships: update own" on public.church_memberships;
create policy "memberships: update own" on public.church_memberships
  for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

drop policy if exists "memberships: delete own" on public.church_memberships;
create policy "memberships: delete own" on public.church_memberships
  for delete to authenticated using (user_id = (select auth.uid()));

-- 연결은 나와 관련된 것만 보임. 만들기·수락·끊기는 아래 함수로만
drop policy if exists "connections: read mine" on public.connections;
create policy "connections: read mine" on public.connections
  for select to authenticated
  using (requester_id = (select auth.uid()) or addressee_id = (select auth.uid()));

-- 6) 교회 검색 (이 교회를 적은 사람 수도 함께, 비공개 이력도 숫자로만 셈)
create or replace function public.search_churches(q text)
returns table (id uuid, name text, region text, kind text, member_count int)
language sql
stable
security definer
set search_path = ''
as $$
  select c.id, c.name, c.region, c.kind,
    (select count(distinct m.user_id) from public.church_memberships m where m.church_id = c.id)::int
  from public.churches c
  where char_length(btrim(q)) >= 1
    and c.search_key like '%' || lower(regexp_replace(q, '\s', '', 'g')) || '%'
  order by (c.search_key = lower(regexp_replace(q, '\s', '', 'g'))) desc,
    (select count(*) from public.church_memberships m where m.church_id = c.id) desc,
    c.name
  limit 30;
$$;

-- 7) 같은 시기 함께했을 수 있는 사람 추천
--    나와 상대 둘 다 그 교회 이력을 '공개'로 둔 경우만, 다닌 해가 1년 이상 겹치면 추천
--    이미 연결됐거나 요청이 오간 사람, 이름이 없는 사람은 빼고 겹친 기간이 긴 순서
create or replace function public.suggest_people()
returns table (
  user_id uuid,
  display_name text,
  bio text,
  church_name text,
  department text,
  overlap_start int,
  overlap_end int,
  same_department boolean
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
    b.overlap_start, b.overlap_end, b.same_department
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

-- 8) 연결 요청 / 수락 / 끊기
--    상대가 이미 나에게 요청했다면 요청하는 순간 바로 연결됨
create or replace function public.request_connection(target uuid)
returns text
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  existing public.connections;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if target is null or target = uid then raise exception 'invalid target'; end if;
  if not exists (select 1 from public.profiles where id = target) then raise exception 'user not found'; end if;

  select * into existing from public.connections c
  where (c.requester_id = uid and c.addressee_id = target)
     or (c.requester_id = target and c.addressee_id = uid);

  if existing is null then
    insert into public.connections (requester_id, addressee_id) values (uid, target);
    return 'pending';
  end if;

  if existing.status = 'pending' and existing.addressee_id = uid then
    update public.connections set status = 'accepted', responded_at = now()
    where requester_id = target and addressee_id = uid;
    return 'accepted';
  end if;

  return existing.status;
end;
$$;

create or replace function public.accept_connection(requester uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.connections set status = 'accepted', responded_at = now()
  where requester_id = requester and addressee_id = (select auth.uid()) and status = 'pending';
  if not found then raise exception 'request not found'; end if;
end;
$$;

-- 요청 취소, 받은 요청 거절, 연결 끊기 모두 이것 하나로
create or replace function public.remove_connection(other uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.connections c
  where (c.requester_id = (select auth.uid()) and c.addressee_id = other)
     or (c.addressee_id = (select auth.uid()) and c.requester_id = other);
$$;

-- 9) 내 연결 목록 (받은 요청, 보낸 요청, 연결됨)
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
  c.responded_at
from public.connections c
join public.profiles p
  on p.id = case when c.requester_id = (select auth.uid()) then c.addressee_id else c.requester_id end
where c.requester_id = (select auth.uid()) or c.addressee_id = (select auth.uid());

-- 10) 교회 이력 + 교회 이름 (보이는 것만)
create or replace view public.church_history
with (security_invoker = true)
as
select m.id, m.user_id, m.church_id, c.name as church_name, c.region, c.kind,
  m.department, m.start_year, m.end_year, m.visibility, m.created_at
from public.church_memberships m
join public.churches c on c.id = m.church_id;

-- 11) 피드에 글쓴이 id 추가 (익명 글은 비움) → 이름을 누르면 프로필로 이동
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
  case when r.is_anonymous then null else r.author_id end as author_id
from public.prayer_requests r
left join public.profiles p on p.id = r.author_id
left join public.groups g on g.id = r.group_id;

-- 12) 사용 권한
grant select, insert on public.churches to authenticated;
grant select, insert, update, delete on public.church_memberships to authenticated;
grant select on public.connections to authenticated;
grant select on public.my_connections to authenticated;
grant select on public.church_history to authenticated;
grant select on public.prayer_feed to authenticated;

revoke execute on function public.is_connected(uuid) from public, anon;
revoke execute on function public.search_churches(text) from public, anon;
revoke execute on function public.suggest_people() from public, anon;
revoke execute on function public.request_connection(uuid) from public, anon;
revoke execute on function public.accept_connection(uuid) from public, anon;
revoke execute on function public.remove_connection(uuid) from public, anon;
grant execute on function public.is_connected(uuid) to authenticated;
grant execute on function public.search_churches(text) to authenticated;
grant execute on function public.suggest_people() to authenticated;
grant execute on function public.request_connection(uuid) to authenticated;
grant execute on function public.accept_connection(uuid) to authenticated;
grant execute on function public.remove_connection(uuid) to authenticated;
