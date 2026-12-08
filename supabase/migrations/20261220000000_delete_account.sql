-- PrayWith 첫 빌드 준비: 앱 안에서 계정과 모든 기록 삭제 (애플 심사 요구사항)
-- 1~3주차 SQL을 실행한 상태에서 SQL Editor 에 붙여넣고 Run 하면 됩니다. 여러 번 실행해도 안전합니다.

-- 내가 방장인 그룹에 다른 멤버가 남아 있으면, 가장 먼저 들어온 멤버에게 방장을 넘김
-- 그 뒤 계정을 지우면 프로필, 기도제목, 근황, 기도 기록, 한마디, 그룹 멤버십이 모두 함께 지워짐
create or replace function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  g record;
  next_owner uuid;
begin
  if uid is null then
    raise exception 'not signed in';
  end if;

  for g in
    select m.group_id from public.group_members m
    where m.user_id = uid and m.role = 'owner'
  loop
    select m.user_id into next_owner
    from public.group_members m
    where m.group_id = g.group_id and m.user_id <> uid
    order by m.joined_at
    limit 1;

    if next_owner is null then
      delete from public.groups where id = g.group_id;  -- 혼자 있던 그룹은 삭제
    else
      update public.group_members set role = 'owner'
      where group_id = g.group_id and user_id = next_owner;
      update public.groups set created_by = next_owner where id = g.group_id;
    end if;
  end loop;

  delete from auth.users where id = uid;
end;
$$;

revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
