-- PrayWith 2주차: 기도 루프 (한마디, 근황, 응답됨, 수정·삭제)
-- 1주차 SQL을 이미 실행한 상태에서, Supabase 대시보드 > SQL Editor 에 통째로 붙여넣고 Run 하면 됩니다.
-- 여러 번 실행해도 안전합니다.

-- 1) 기도제목: '응답됨' 날짜, 내용 수정 시각
alter table public.prayer_requests add column if not exists answered_at timestamptz;
alter table public.prayer_requests add column if not exists edited_at timestamptz;

-- 내용이 바뀌면 edited_at, 무엇이든 바뀌면 updated_at 을 자동으로 기록
create or replace function public.touch_prayer_request()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  if new.content is distinct from old.content then
    new.edited_at := now();
  end if;
  -- 글쓴이와 작성 시각은 바꿀 수 없음
  new.author_id := old.author_id;
  new.created_at := old.created_at;
  return new;
end;
$$;

drop trigger if exists prayer_requests_touch on public.prayer_requests;
create trigger prayer_requests_touch
  before update on public.prayer_requests
  for each row execute function public.touch_prayer_request();

-- 2) "기도했어요"에 남기는 한마디 (선택)
alter table public.prayers add column if not exists message text;
alter table public.prayers add column if not exists updated_at timestamptz not null default now();

alter table public.prayers drop constraint if exists prayers_message_length;
alter table public.prayers add constraint prayers_message_length
  check (message is null or char_length(btrim(message)) between 1 and 300);

-- 기도제목을 볼 수 있는 사람만 그 기도 기록도 보게 (나중에 그룹 공개가 생겨도 안전)
drop policy if exists "prayers: read all" on public.prayers;
drop policy if exists "prayers: read visible" on public.prayers;
create policy "prayers: read visible" on public.prayers
  for select to authenticated
  using (exists (select 1 from public.prayer_requests r where r.id = request_id));

drop policy if exists "prayers: insert own" on public.prayers;
create policy "prayers: insert own" on public.prayers
  for insert to authenticated
  with check (
    user_id = (select auth.uid())
    and exists (select 1 from public.prayer_requests r where r.id = request_id)
  );

drop policy if exists "prayers: update own" on public.prayers;
create policy "prayers: update own" on public.prayers
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- 3) 근황: 글쓴이가 기도제목 아래에 이어 붙이는 소식
create table if not exists public.prayer_updates (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.prayer_requests (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  content text not null check (char_length(btrim(content)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index if not exists prayer_updates_request_idx on public.prayer_updates (request_id, created_at);

alter table public.prayer_updates enable row level security;

drop policy if exists "updates: read visible" on public.prayer_updates;
create policy "updates: read visible" on public.prayer_updates
  for select to authenticated
  using (exists (select 1 from public.prayer_requests r where r.id = request_id));

drop policy if exists "updates: insert by request author" on public.prayer_updates;
create policy "updates: insert by request author" on public.prayer_updates
  for insert to authenticated
  with check (
    author_id = (select auth.uid())
    and exists (
      select 1 from public.prayer_requests r
      where r.id = request_id and r.author_id = (select auth.uid())
    )
  );

drop policy if exists "updates: delete own" on public.prayer_updates;
create policy "updates: delete own" on public.prayer_updates
  for delete to authenticated
  using (author_id = (select auth.uid()));

-- 4) 피드 뷰 다시 만들기: 응답됨, 근황 수, 한마디 수, 내 한마디 추가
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
  (select max(u.created_at) from public.prayer_updates u where u.request_id = r.id) as last_update_at
from public.prayer_requests r
left join public.profiles p on p.id = r.author_id;

-- 5) 한마디 목록 뷰 (기도해준 사람 이름과 함께)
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
  p.display_name as author_name
from public.prayers x
left join public.profiles p on p.id = x.user_id
where x.message is not null;

-- 6) 사용 권한 (이 Supabase 프로젝트는 자동으로 주지 않으므로 직접 부여)
grant select, insert, update, delete on public.prayers to authenticated;
grant select, insert, delete on public.prayer_updates to authenticated;
grant select on public.prayer_feed to authenticated;
grant select on public.prayer_messages to authenticated;
