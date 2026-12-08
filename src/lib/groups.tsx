import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Share } from 'react-native';

import { t } from './i18n';
import { supabase } from './supabase';
import type { Group } from './types';

type GroupsState = {
  groups: Group[];
  loaded: boolean;
  error: string | null;
  refresh: () => Promise<void>;
};

const GroupsContext = createContext<GroupsState | null>(null);

/** 내가 속한 그룹 목록을 여러 화면(피드, 올리기, 나)에서 같이 씀 */
export function GroupsProvider({ children }: { children: ReactNode }) {
  const [groups, setGroups] = useState<Group[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    const { data, error: loadError } = await supabase
      .from('my_groups')
      .select('*')
      .order('created_at', { ascending: true });
    setError(loadError?.message ?? null);
    if (data) setGroups(data as Group[]);
    setLoaded(true);
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const value = useMemo(() => ({ groups, loaded, error, refresh }), [groups, loaded, error, refresh]);
  return <GroupsContext.Provider value={value}>{children}</GroupsContext.Provider>;
}

export function useGroups() {
  const value = useContext(GroupsContext);
  if (!value) throw new Error('useGroups must be used inside GroupsProvider');
  return value;
}

/** 그룹 만들기 → 새 그룹 id */
export async function createGroup(name: string) {
  const { data, error } = await supabase.rpc('create_group', { group_name: name });
  return { group: data as { id: string } | null, error };
}

/** 초대 코드로 참여 → 그룹 id */
export async function joinGroup(code: string) {
  const { data, error } = await supabase.rpc('join_group', { code: normalizeCode(code) });
  return { group: data as { id: string } | null, error };
}

export function normalizeCode(code: string) {
  return code.replace(/\s/g, '').toUpperCase();
}

/** 카톡 등으로 초대 메시지 보내기 (폰의 공유 창을 띄움) */
export function shareInvite(group: Pick<Group, 'name' | 'invite_code'>) {
  return Share.share({ message: t.inviteMessage(group.name, group.invite_code) });
}
