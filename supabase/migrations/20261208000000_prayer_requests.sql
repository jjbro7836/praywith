-- PrayWith 1주차: 프로필, 기도제목, "기도했어요" 기록
-- Supabase 대시보드 > SQL Editor 에 통째로 붙여넣고 Run 하면 됩니다.

-- 1) 프로필: 로그인한(익명 포함) 사용자마다 하나씩 자동 생성
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 50),
  locale text,                       -- 예: ko-KR, en-US (BCP 47)
  country_code text check (country_code ~ '^[A-Z]{2}$'),  -- 예: KR, US (ISO 3166-1)
  time_zone text,                    -- 예: Asia/Seoul (IANA)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = ''
as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 이 SQL보다 먼저 앱을 켜서 이미 만들어진 계정에도 프로필 채우기
insert into public.profiles (id)
select id from auth.users
on conflict do nothing;

-- 2) 기도제목
create table if not exists public.prayer_requests (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  content text not null check (char_length(btrim(content)) between 1 and 2000),
  language text,                     -- 작성 언어 (BCP 47), 나중에 언어별 피드/번역에 사용
  visibility text not null default 'public' check (visibility in ('public')),  -- 이후 'connections', 'private' 등 추가
  is_anonymous boolean not null default false,  -- 이름 숨기고 올리기
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists prayer_requests_created_at_idx on public.prayer_requests (created_at desc);
create index if not exists prayer_requests_author_idx on public.prayer_requests (author_id);

-- 3) "기도했어요" (한 사람이 한 기도제목에 한 번)
create table if not exists public.prayers (
  request_id uuid not null references public.prayer_requests (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (request_id, user_id)
);

create index if not exists prayers_user_idx on public.prayers (user_id);

-- 4) 보안 규칙 (Row Level Security)
alter table public.profiles enable row level security;
alter table public.prayer_requests enable row level security;
alter table public.prayers enable row level security;

-- 지금은 표시 이름만 쓰므로 로그인한 사용자끼리 읽기 허용.
-- 공개 여부를 고르는 항목(출석 교회 등)은 2주차 이후 별도 테이블/규칙으로 분리.
drop policy if exists "profiles: read all" on public.profiles;
create policy "profiles: read all" on public.profiles
  for select to authenticated using (true);

drop policy if exists "profiles: insert own" on public.profiles;
create policy "profiles: insert own" on public.profiles
  for insert to authenticated with check (id = (select auth.uid()));

drop policy if exists "profiles: update own" on public.profiles;
create policy "profiles: update own" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

drop policy if exists "requests: read public" on public.prayer_requests;
create policy "requests: read public" on public.prayer_requests
  for select to authenticated using (visibility = 'public' or author_id = (select auth.uid()));

drop policy if exists "requests: insert own" on public.prayer_requests;
create policy "requests: insert own" on public.prayer_requests
  for insert to authenticated with check (author_id = (select auth.uid()));

drop policy if exists "requests: update own" on public.prayer_requests;
create policy "requests: update own" on public.prayer_requests
  for update to authenticated using (author_id = (select auth.uid())) with check (author_id = (select auth.uid()));

drop policy if exists "requests: delete own" on public.prayer_requests;
create policy "requests: delete own" on public.prayer_requests
  for delete to authenticated using (author_id = (select auth.uid()));

drop policy if exists "prayers: read all" on public.prayers;
create policy "prayers: read all" on public.prayers
  for select to authenticated using (true);

drop policy if exists "prayers: insert own" on public.prayers;
create policy "prayers: insert own" on public.prayers
  for insert to authenticated with check (user_id = (select auth.uid()));

drop policy if exists "prayers: delete own" on public.prayers;
create policy "prayers: delete own" on public.prayers
  for delete to authenticated using (user_id = (select auth.uid()));

-- 5) 피드용 뷰: 기도 수와 "내가 기도했는지"를 함께 보여줌 (RLS를 그대로 따름)
create or replace view public.prayer_feed
with (security_invoker = true)
as
select
  r.id,
  r.content,
  r.language,
  r.is_anonymous,
  r.created_at,
  r.author_id = (select auth.uid()) as is_mine,
  case when r.is_anonymous then null else p.display_name end as author_name,
  (select count(*) from public.prayers x where x.request_id = r.id)::int as prayer_count,
  exists (select 1 from public.prayers x where x.request_id = r.id and x.user_id = (select auth.uid())) as prayed_by_me
from public.prayer_requests r
left join public.profiles p on p.id = r.author_id;

grant select on public.prayer_feed to authenticated;

-- 6) 테이블 사용 권한 (최근 Supabase 프로젝트는 자동으로 주지 않으므로 직접 부여)
grant usage on schema public to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select, insert, update, delete on public.prayer_requests to authenticated;
grant select, insert, delete on public.prayers to authenticated;
grant select on public.prayer_feed to authenticated;
