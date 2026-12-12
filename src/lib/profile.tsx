import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { useSession } from './session';
import { supabase } from './supabase';
import type { ChurchHistory, Connection } from './types';

type MyProfile = { display_name: string | null; bio: string | null; avatar_url: string | null };

type ProfileState = {
  profile: MyProfile;
  churches: ChurchHistory[];
  connections: Connection[];
  /** 받은 연결 요청 수 (나 탭 배지) */
  receivedCount: number;
  loaded: boolean;
  refresh: () => Promise<void>;
  saveProfile: (next: Partial<MyProfile>) => Promise<{ error: string | null }>;
};

const ProfileContext = createContext<ProfileState | null>(null);

/** 내 프로필·교회 이력·연결을 여러 화면(나, 프로필 수정, 상대 프로필)에서 같이 씀 */
export function ProfileProvider({ children }: { children: ReactNode }) {
  const session = useSession();
  const uid = session.user.id;
  const [profile, setProfile] = useState<MyProfile>({ display_name: null, bio: null, avatar_url: null });
  const [churches, setChurches] = useState<ChurchHistory[]>([]);
  const [connections, setConnections] = useState<Connection[]>([]);
  const [loaded, setLoaded] = useState(false);

  const refresh = useCallback(async () => {
    const [p, c, k] = await Promise.all([
      supabase.from('profiles').select('display_name, bio, avatar_url').eq('id', uid).single(),
      supabase
        .from('church_history')
        .select('*')
        .eq('user_id', uid)
        .order('start_year', { ascending: false }),
      supabase.from('my_connections').select('*').order('created_at', { ascending: false }),
    ]);
    if (p.data) setProfile(p.data as MyProfile);
    if (c.data) setChurches(c.data as ChurchHistory[]);
    if (k.data) setConnections(k.data as Connection[]);
    setLoaded(true);
  }, [uid]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const saveProfile = useCallback(
    async (next: Partial<MyProfile>) => {
      const { error } = await supabase
        .from('profiles')
        .update({ ...next, updated_at: new Date().toISOString() })
        .eq('id', uid);
      if (!error) setProfile((prev) => ({ ...prev, ...next }));
      return { error: error?.message ?? null };
    },
    [uid],
  );

  const receivedCount = connections.filter((c) => c.state === 'received').length;

  const value = useMemo(
    () => ({ profile, churches, connections, receivedCount, loaded, refresh, saveProfile }),
    [profile, churches, connections, receivedCount, loaded, refresh, saveProfile],
  );
  return <ProfileContext.Provider value={value}>{children}</ProfileContext.Provider>;
}

export function useMyProfile() {
  const value = useContext(ProfileContext);
  if (!value) throw new Error('useMyProfile must be used inside ProfileProvider');
  return value;
}
