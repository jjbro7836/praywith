-- PrayWith 7번: 1:1 메시지(DM), 메시지 요청함, 차단·신고, 새 메시지 알림
-- 1~6번 SQL을 실행한 상태에서 SQL Editor 에 붙여넣고 Run 하면 됩니다. 여러 번 실행해도 안전합니다.
--
-- 규칙
--  * 서로 연결된 사람, 같은 그룹 멤버  → 바로 대화
--  * 그 밖의 사람                     → '메시지 요청'으로 감. 받은 사람이 수락(또는 답장)해야 대화가 열림
--                                      수락 전에는 보낸 사람이 메시지를 3개까지만 보낼 수 있음
--  * 둘 중 한 사람이라도 차단했으면      → 메시지·연결 요청 모두 안 됨
--  * 새 요청은 하루 20개, 메시지는 1분에 20개까지 (스팸 방지)

-- 0) 알림 보내기에 쓰는 확장 (Supabase에 기본으로 들어 있음)
create extension if not exists pg_net with schema extensions;

-- 1) 차단
create table if not exists public.user_blocks (
  blocker_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index if not exists user_blocks_blocked_idx on public.user_blocks (blocked_id);

-- 둘 사이에 어느 쪽이든 차단이 있는지
create or replace function public.is_blocked_between(a uuid, b uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.user_blocks k
    where (k.blocker_id = a and k.blocked_id = b) or (k.blocker_id = b and k.blocked_id = a)
  );
$$;

-- 나와 같은 그룹에 있는 사람인지
create or replace function public.shares_group(other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.group_members a
    join public.group_members b on b.group_id = a.group_id
    where a.user_id = (select auth.uid()) and b.user_id = other
  );
$$;

-- 요청 없이 바로 대화할 수 있는 사이인지 (연결됨 또는 같은 그룹)
create or replace function public.can_dm_directly(other uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select public.is_connected(other) or public.shares_group(other);
$$;

-- 2) 대화방 (두 사람 사이에 하나만)
create table if not exists public.dm_threads (
  id uuid primary key default gen_random_uuid(),
  user_low uuid not null references public.profiles (id) on delete cascade,
  user_high uuid not null references public.profiles (id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'request')),
  requester_id uuid references public.profiles (id) on delete cascade,  -- 처음 말을 건 사람
  created_at timestamptz not null default now(),
  accepted_at timestamptz,
  last_message_at timestamptz,
  low_read_at timestamptz,   -- user_low 가 마지막으로 읽은 시각
  high_read_at timestamptz,  -- user_high 가 마지막으로 읽은 시각
  unique (user_low, user_high),
  check (user_low < user_high)
);
create index if not exists dm_threads_high_idx on public.dm_threads (user_high);

create table if not exists public.dm_messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.dm_threads (id) on delete cascade,
  sender_id uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists dm_messages_thread_idx on public.dm_messages (thread_id, created_at desc);
create index if not exists dm_messages_sender_idx on public.dm_messages (sender_id, created_at desc);

-- 내가 그 대화방에 있는지
create or replace function public.is_dm_participant(tid uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.dm_threads t
    where t.id = tid and (select auth.uid()) in (t.user_low, t.user_high)
  );
$$;

-- 3) 신고 (운영자가 Supabase > Table Editor > user_reports 에서 확인)
create table if not exists public.user_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid default auth.uid() references public.profiles (id) on delete set null,
  reported_id uuid references public.profiles (id) on delete set null,
  thread_id uuid references public.dm_threads (id) on delete set null,
  message_id uuid references public.dm_messages (id) on delete set null,
  reason text not null check (reason in ('spam', 'proselytizing', 'harassment', 'inappropriate', 'other')),
  detail text check (char_length(detail) <= 500),
  reported_name text,      -- 신고 당시 이름 (계정이 지워져도 남도록)
  message_body text,       -- 신고한 메시지 내용 (지워져도 남도록)
  created_at timestamptz not null default now(),
  resolved_at timestamptz, -- 운영자가 처리하면 날짜를 적어둠
  note text                -- 운영자 메모
);

-- 4) 알림 받을 폰 (Expo 푸시 토큰)
create table if not exists public.push_tokens (
  token text primary key check (char_length(token) <= 200),
  user_id uuid not null references public.profiles (id) on delete cascade,
  platform text check (platform in ('ios', 'android')),
  updated_at timestamptz not null default now()
);
create index if not exists push_tokens_user_idx on public.push_tokens (user_id);

-- 5) 보안 규칙: 읽기만 직접, 쓰기는 모두 아래 함수로만
alter table public.user_blocks enable row level security;
alter table public.dm_threads enable row level security;
alter table public.dm_messages enable row level security;
alter table public.user_reports enable row level security;
alter table public.push_tokens enable row level security;

drop policy if exists "blocks: read mine" on public.user_blocks;
create policy "blocks: read mine" on public.user_blocks
  for select to authenticated using (blocker_id = (select auth.uid()));

drop policy if exists "dm threads: read mine" on public.dm_threads;
create policy "dm threads: read mine" on public.dm_threads
  for select to authenticated using ((select auth.uid()) in (user_low, user_high));

drop policy if exists "dm messages: read mine" on public.dm_messages;
create policy "dm messages: read mine" on public.dm_messages
  for select to authenticated using (public.is_dm_participant(thread_id));

-- 신고와 푸시 토큰은 앱에서 읽을 필요 없음 (정책 없음 = 아무도 못 읽음, 대시보드에서는 보임)

-- 6) 대화 시작: 대화방 id 를 돌려줌 (이미 있으면 그 방)
create or replace function public.start_dm(target uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  lo uuid;
  hi uuid;
  th public.dm_threads;
  direct boolean;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if target is null or target = uid then raise exception 'invalid target'; end if;
  if not exists (select 1 from public.profiles where id = target) then raise exception 'user not found'; end if;
  if public.is_blocked_between(uid, target) then raise exception 'blocked' using errcode = 'P0001', hint = 'blocked'; end if;

  lo := least(uid, target);
  hi := greatest(uid, target);
  direct := public.can_dm_directly(target);

  select * into th from public.dm_threads t where t.user_low = lo and t.user_high = hi;

  if th.id is not null then
    -- 그 사이 연결됐거나 같은 그룹이 됐으면 요청을 대화로 바꿈
    if th.status = 'request' and direct then
      update public.dm_threads set status = 'active', accepted_at = now() where id = th.id;
    end if;
    return th.id;
  end if;

  if not direct and (
    select count(*) from public.dm_threads t
    where t.requester_id = uid and t.status = 'request' and t.created_at > now() - interval '1 day'
  ) >= 20 then
    raise exception 'too many requests' using hint = 'rate_limited';
  end if;

  insert into public.dm_threads (user_low, user_high, status, requester_id, accepted_at)
  values (lo, hi, case when direct then 'active' else 'request' end, uid, case when direct then now() end)
  returning * into th;
  return th.id;
end;
$$;

-- 7) 메시지 보내기
create or replace function public.send_dm(thread uuid, content text)
returns public.dm_messages
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  th public.dm_threads;
  other uuid;
  msg public.dm_messages;
begin
  if uid is null then raise exception 'not signed in'; end if;
  select * into th from public.dm_threads t where t.id = thread for update;
  if th.id is null or uid not in (th.user_low, th.user_high) then raise exception 'thread not found'; end if;
  other := case when th.user_low = uid then th.user_high else th.user_low end;

  if public.is_blocked_between(uid, other) then raise exception 'blocked' using hint = 'blocked'; end if;
  if char_length(btrim(coalesce(content, ''))) = 0 then raise exception 'empty message'; end if;

  if (select count(*) from public.dm_messages m
      where m.sender_id = uid and m.created_at > now() - interval '1 minute') >= 20 then
    raise exception 'too many messages' using hint = 'rate_limited';
  end if;

  if th.status = 'request' then
    if public.can_dm_directly(other) or uid <> th.requester_id then
      -- 연결·같은 그룹이 됐거나, 요청 받은 사람이 답장하면 = 수락
      update public.dm_threads set status = 'active', accepted_at = now() where id = th.id;
    elsif (select count(*) from public.dm_messages m where m.thread_id = th.id and m.sender_id = uid) >= 3 then
      raise exception 'request limit' using hint = 'request_limit';
    end if;
  end if;

  insert into public.dm_messages (thread_id, sender_id, body)
  values (th.id, uid, btrim(content))
  returning * into msg;

  update public.dm_threads set
    last_message_at = msg.created_at,
    low_read_at = case when user_low = uid then msg.created_at else low_read_at end,
    high_read_at = case when user_high = uid then msg.created_at else high_read_at end
  where id = th.id;

  return msg;
end;
$$;

-- 8) 받은 요청 수락 / 삭제, 읽음 표시
create or replace function public.accept_dm_request(thread uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.dm_threads set status = 'active', accepted_at = now()
  where id = thread and status = 'request'
    and requester_id <> (select auth.uid())
    and (select auth.uid()) in (user_low, user_high);
  if not found then raise exception 'request not found'; end if;
end;
$$;

-- 요청을 지우면 그 대화방과 메시지가 함께 사라짐 (상대는 알 수 없음)
create or replace function public.decline_dm_request(thread uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.dm_threads
  where id = thread and status = 'request'
    and requester_id <> (select auth.uid())
    and (select auth.uid()) in (user_low, user_high);
  if not found then raise exception 'request not found'; end if;
end;
$$;

create or replace function public.mark_dm_read(thread uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  update public.dm_threads set
    low_read_at = case when user_low = (select auth.uid()) then now() else low_read_at end,
    high_read_at = case when user_high = (select auth.uid()) then now() else high_read_at end
  where id = thread and (select auth.uid()) in (user_low, user_high);
$$;

-- 9) 차단 / 차단 해제 / 신고
--    차단하면 연결도 끊기고, 서로 메시지·연결 요청을 못 함. 상대에게 알리지 않음
create or replace function public.block_user(target uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'not signed in'; end if;
  if target is null or target = uid then raise exception 'invalid target'; end if;
  insert into public.user_blocks (blocker_id, blocked_id) values (uid, target) on conflict do nothing;
  delete from public.connections c
  where (c.requester_id = uid and c.addressee_id = target) or (c.requester_id = target and c.addressee_id = uid);
  -- 아직 수락 안 한 요청이면 지움
  delete from public.dm_threads t
  where t.user_low = least(uid, target) and t.user_high = greatest(uid, target) and t.status = 'request';
end;
$$;

create or replace function public.unblock_user(target uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.user_blocks where blocker_id = (select auth.uid()) and blocked_id = target;
$$;

create or replace function public.report_user(target uuid, reason text, detail text default null, message uuid default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  msg public.dm_messages;
begin
  if uid is null then raise exception 'not signed in'; end if;
  if target is null or target = uid then raise exception 'invalid target'; end if;
  if (select count(*) from public.user_reports r
      where r.reporter_id = uid and r.created_at > now() - interval '1 day') >= 30 then
    raise exception 'too many reports' using hint = 'rate_limited';
  end if;

  if message is not null then
    select m.* into msg from public.dm_messages m
    where m.id = message and m.sender_id = target and public.is_dm_participant(m.thread_id);
  end if;

  insert into public.user_reports (reporter_id, reported_id, thread_id, message_id, reason, detail, reported_name, message_body)
  values (uid, target, msg.thread_id, msg.id, reason, nullif(btrim(detail), ''),
    (select p.display_name from public.profiles p where p.id = target), msg.body);
end;
$$;

-- 10) 알림 받을 폰 등록 / 해제 (같은 폰이 다른 계정으로 바뀌면 새 계정으로 옮김)
drop function if exists public.save_push_token(text, text);
create function public.save_push_token(push_token text, device text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then raise exception 'not signed in'; end if;
  if push_token !~ '^Expo(nent)?PushToken\[.+\]$' then raise exception 'invalid token'; end if;
  insert into public.push_tokens as k (token, user_id, platform, updated_at)
  values (push_token, (select auth.uid()), device, now())
  on conflict on constraint push_tokens_pkey
  do update set user_id = excluded.user_id, platform = excluded.platform, updated_at = now();
end;
$$;

drop function if exists public.remove_push_token(text);
create function public.remove_push_token(push_token text)
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.push_tokens k where k.token = push_token and k.user_id = (select auth.uid());
$$;

-- 11) 새 메시지가 오면 상대 폰으로 알림 (Expo 푸시 서버로 보냄)
--     알림이 실패해도 메시지는 그대로 저장됨
create or replace function public.notify_new_dm()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  th public.dm_threads;
  recipient uuid;
  sender_name text;
  title text;
  body text;
  payload jsonb;
begin
  select * into th from public.dm_threads t where t.id = new.thread_id;
  recipient := case when th.user_low = new.sender_id then th.user_high else th.user_low end;

  if public.is_blocked_between(new.sender_id, recipient) then return new; end if;
  -- 요청은 첫 메시지만 알림 (여러 번 울리지 않게)
  if th.status = 'request'
     and (select count(*) from public.dm_messages m where m.thread_id = th.id) > 1 then
    return new;
  end if;

  select coalesce(nullif(btrim(p.display_name), ''), 'PrayWith') into sender_name
  from public.profiles p where p.id = new.sender_id;

  if th.status = 'request' then
    title := 'PrayWith';
    body := sender_name || '님이 메시지 요청을 보냈어요';
  else
    title := sender_name;
    body := left(new.body, 120);
  end if;

  select jsonb_agg(jsonb_build_object(
    'to', k.token,
    'title', title,
    'body', body,
    'sound', 'default',
    'channelId', 'messages',
    'data', jsonb_build_object('type', 'dm', 'threadId', th.id)
  ))
  into payload
  from public.push_tokens k
  where k.user_id = recipient;

  if payload is null or to_regnamespace('net') is null then return new; end if;

  begin
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      body := payload,
      headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb
    );
  exception when others then
    null;  -- 알림 실패는 무시
  end;
  return new;
end;
$$;

drop trigger if exists dm_messages_notify on public.dm_messages;
create trigger dm_messages_notify
  after insert on public.dm_messages
  for each row execute function public.notify_new_dm();

-- 12) 내 대화 목록 (차단한 사람과의 대화는 숨김, 메시지가 하나도 없는 방도 숨김)
create or replace view public.my_dm_threads
with (security_invoker = true)
as
with mine as (
  select
    t.*,
    case when t.user_low = (select auth.uid()) then t.user_high else t.user_low end as other_id,
    case when t.user_low = (select auth.uid()) then t.low_read_at else t.high_read_at end as my_read_at
  from public.dm_threads t
  where (select auth.uid()) in (t.user_low, t.user_high)
)
select
  m.id,
  m.other_id,
  p.display_name as other_name,
  p.avatar_url as other_avatar_url,
  m.status,
  (m.status = 'request' and m.requester_id <> (select auth.uid())) as is_incoming_request,
  (m.status = 'request' and m.requester_id = (select auth.uid())) as is_outgoing_request,
  m.created_at,
  m.last_message_at,
  last.body as last_message,
  last.sender_id = (select auth.uid()) as last_is_mine,
  (select count(*) from public.dm_messages x
    where x.thread_id = m.id and x.sender_id <> (select auth.uid())
      and (m.my_read_at is null or x.created_at > m.my_read_at))::int as unread_count
from mine m
join public.profiles p on p.id = m.other_id
left join lateral (
  select x.body, x.sender_id from public.dm_messages x
  where x.thread_id = m.id order by x.created_at desc limit 1
) last on true
where m.last_message_at is not null
  and not exists (
    select 1 from public.user_blocks k
    where k.blocker_id = (select auth.uid()) and k.blocked_id = m.other_id
  );

-- 내가 차단한 사람 목록
create or replace view public.my_blocks
with (security_invoker = true)
as
select k.blocked_id as user_id, p.display_name, p.avatar_url, k.created_at
from public.user_blocks k
join public.profiles p on p.id = k.blocked_id
where k.blocker_id = (select auth.uid());

-- 13) 차단한 사이에는 연결 요청도 안 되게 (5번의 함수를 다시 만듦, 차단 검사만 추가)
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
  if public.is_blocked_between(uid, target) then raise exception 'blocked' using hint = 'blocked'; end if;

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

-- 14) 실시간: 새 메시지가 오면 앱 화면에 바로 뜨도록
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'dm_messages'
     ) then
    alter publication supabase_realtime add table public.dm_messages;
  end if;
end;
$$;

-- 15) 사용 권한
grant select on public.user_blocks to authenticated;
grant select on public.dm_threads to authenticated;
grant select on public.dm_messages to authenticated;
grant select on public.my_dm_threads to authenticated;
grant select on public.my_blocks to authenticated;

revoke execute on function public.is_blocked_between(uuid, uuid) from public, anon;
revoke execute on function public.shares_group(uuid) from public, anon;
revoke execute on function public.can_dm_directly(uuid) from public, anon;
revoke execute on function public.is_dm_participant(uuid) from public, anon;
revoke execute on function public.start_dm(uuid) from public, anon;
revoke execute on function public.send_dm(uuid, text) from public, anon;
revoke execute on function public.accept_dm_request(uuid) from public, anon;
revoke execute on function public.decline_dm_request(uuid) from public, anon;
revoke execute on function public.mark_dm_read(uuid) from public, anon;
revoke execute on function public.block_user(uuid) from public, anon;
revoke execute on function public.unblock_user(uuid) from public, anon;
revoke execute on function public.report_user(uuid, text, text, uuid) from public, anon;
revoke execute on function public.save_push_token(text, text) from public, anon;
revoke execute on function public.remove_push_token(text) from public, anon;
revoke execute on function public.request_connection(uuid) from public, anon;
revoke execute on function public.notify_new_dm() from public, anon, authenticated;

grant execute on function public.is_blocked_between(uuid, uuid) to authenticated;
grant execute on function public.shares_group(uuid) to authenticated;
grant execute on function public.can_dm_directly(uuid) to authenticated;
grant execute on function public.is_dm_participant(uuid) to authenticated;
grant execute on function public.start_dm(uuid) to authenticated;
grant execute on function public.send_dm(uuid, text) to authenticated;
grant execute on function public.accept_dm_request(uuid) to authenticated;
grant execute on function public.decline_dm_request(uuid) to authenticated;
grant execute on function public.mark_dm_read(uuid) to authenticated;
grant execute on function public.block_user(uuid) to authenticated;
grant execute on function public.unblock_user(uuid) to authenticated;
grant execute on function public.report_user(uuid, text, text, uuid) to authenticated;
grant execute on function public.save_push_token(text, text) to authenticated;
grant execute on function public.remove_push_token(text) to authenticated;
grant execute on function public.request_connection(uuid) to authenticated;
