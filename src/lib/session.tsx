import type { Session } from '@supabase/supabase-js';
import { createContext, useContext, type ReactNode } from 'react';

import { useAnonymousSession } from './useAnonymousSession';

type SessionState = ReturnType<typeof useAnonymousSession>;

const SessionContext = createContext<SessionState | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const state = useAnonymousSession();
  return <SessionContext.Provider value={state}>{children}</SessionContext.Provider>;
}

export function useSessionState() {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSessionState must be used inside SessionProvider');
  return value;
}

/** 로그인(익명 포함)이 끝난 뒤의 화면에서만 사용 */
export function useSession(): Session {
  const { session } = useSessionState();
  if (!session) throw new Error('No session yet');
  return session;
}
