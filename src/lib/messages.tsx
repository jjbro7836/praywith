import { router } from 'expo-router';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Alert, AppState } from 'react-native';

import { t } from './i18n';
import { useSession } from './session';
import { supabase } from './supabase';
import type { BlockedUser, DmMessage, DmThread, ReportReason } from './types';

type DbError = { message: string; hint?: string | null } | null;

/** 서버 오류를 사람이 읽을 문장으로 */
export function dmErrorText(error: DbError) {
  if (!error) return '';
  switch (error.hint) {
    case 'blocked':
      return t.dmBlocked;
    case 'request_limit':
      return t.dmRequestLimit;
    case 'rate_limited':
      return t.dmRateLimited;
    default:
      return error.message;
  }
}

// ── 서버 호출 ──────────────────────────────────────────────

export async function startDm(target: string) {
  const { data, error } = await supabase.rpc('start_dm', { target });
  return { threadId: (data as string | null) ?? null, error: error as DbError };
}

export async function sendDm(threadId: string, content: string) {
  const { data, error } = await supabase.rpc('send_dm', { thread: threadId, content });
  return { message: (data as DmMessage | null) ?? null, error: error as DbError };
}

export async function loadDmMessages(threadId: string, before?: string) {
  let query = supabase.from('dm_messages').select('*').eq('thread_id', threadId);
  if (before) query = query.lt('created_at', before);
  const { data, error } = await query.order('created_at', { ascending: false }).limit(50);
  return { messages: (data ?? []) as DmMessage[], error };
}

export async function markDmRead(threadId: string) {
  await supabase.rpc('mark_dm_read', { thread: threadId });
}

export async function acceptDmRequest(threadId: string) {
  const { error } = await supabase.rpc('accept_dm_request', { thread: threadId });
  return { error: error as DbError };
}

export async function declineDmRequest(threadId: string) {
  const { error } = await supabase.rpc('decline_dm_request', { thread: threadId });
  return { error: error as DbError };
}

export async function blockUser(target: string) {
  const { error } = await supabase.rpc('block_user', { target });
  return { error: error as DbError };
}

export async function unblockUser(target: string) {
  const { error } = await supabase.rpc('unblock_user', { target });
  return { error: error as DbError };
}

export async function reportUser(input: { target: string; reason: ReportReason; detail: string; messageId?: string | null }) {
  const { error } = await supabase.rpc('report_user', {
    target: input.target,
    reason: input.reason,
    detail: input.detail,
    message: input.messageId ?? null,
  });
  return { error: error as DbError };
}

export async function loadBlocks() {
  const { data, error } = await supabase.from('my_blocks').select('*').order('created_at', { ascending: false });
  return { blocks: (data ?? []) as BlockedUser[], error };
}

export async function isBlockedByMe(target: string) {
  const { data } = await supabase.from('user_blocks').select('blocked_id').eq('blocked_id', target).maybeSingle();
  return Boolean(data);
}

/** 프로필 등에서 '메시지'를 누르면: 대화방을 열거나 만들고 그 화면으로 이동 */
export async function openDmWith(target: string, myName: string | null | undefined) {
  if (!myName?.trim()) {
    Alert.alert(t.dmNameNeeded);
    return;
  }
  const { threadId, error } = await startDm(target);
  if (error || !threadId) {
    Alert.alert(t.dmStartError, dmErrorText(error));
    return;
  }
  router.push({ pathname: '/dm/[id]', params: { id: threadId } });
}

/** 차단 확인 창 → 차단 */
export function confirmBlock(target: string, name: string, onDone?: () => void) {
  Alert.alert(t.blockConfirm(name), t.blockBody, [
    { text: t.cancel, style: 'cancel' },
    {
      text: t.block,
      style: 'destructive',
      onPress: async () => {
        const { error } = await blockUser(target);
        if (error) {
          Alert.alert(t.postError, error.message);
          return;
        }
        onDone?.();
      },
    },
  ]);
}

// ── 대화 목록과 안 읽은 수 (앱 전체에서 같이 씀) ───────────────────

type MessagesState = {
  threads: DmThread[];
  /** 수락한 대화 */
  chats: DmThread[];
  /** 받은 메시지 요청 */
  requests: DmThread[];
  /** 안 읽은 메시지 수 (수락한 대화만) */
  unreadCount: number;
  loaded: boolean;
  refresh: () => Promise<void>;
};

const MessagesContext = createContext<MessagesState | null>(null);

export function MessagesProvider({ children }: { children: ReactNode }) {
  const session = useSession();
  const [threads, setThreads] = useState<DmThread[]>([]);
  const [loaded, setLoaded] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const refresh = useCallback(async () => {
    const { data } = await supabase
      .from('my_dm_threads')
      .select('*')
      .order('last_message_at', { ascending: false })
      .limit(200);
    if (data) setThreads(data as DmThread[]);
    setLoaded(true);
  }, []);

  useEffect(() => {
    refresh();
    // 앱으로 돌아올 때마다 다시 확인
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    // 새 메시지가 오면 바로 목록 갱신 (보안 규칙상 내 대화의 메시지만 옴)
    const channel = supabase
      .channel(`dm-inbox-${session.user.id}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'dm_messages' }, () => {
        if (timer.current) clearTimeout(timer.current);
        timer.current = setTimeout(refresh, 300);
      })
      .subscribe();
    return () => {
      sub.remove();
      if (timer.current) clearTimeout(timer.current);
      supabase.removeChannel(channel);
    };
  }, [refresh, session.user.id]);

  const value = useMemo(() => {
    const chats = threads.filter((th) => !th.is_incoming_request);
    const requests = threads.filter((th) => th.is_incoming_request);
    const unreadCount = chats.reduce((sum, th) => sum + th.unread_count, 0);
    return { threads, chats, requests, unreadCount, loaded, refresh };
  }, [threads, loaded, refresh]);

  return <MessagesContext.Provider value={value}>{children}</MessagesContext.Provider>;
}

export function useMessages() {
  const value = useContext(MessagesContext);
  if (!value) throw new Error('useMessages must be used inside MessagesProvider');
  return value;
}
