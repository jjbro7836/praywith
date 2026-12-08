import AsyncStorage from '@react-native-async-storage/async-storage';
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
import { AppState } from 'react-native';

import { supabase } from './supabase';
import type { PrayerItem } from './types';

/**
 * 푸시 알림 대신, 앱을 열었을 때 "새로 3명이 기도했어요" / "새 근황"을 보여주기 위한 기록.
 * 기도제목마다 '마지막으로 확인했을 때의 기도 수'와 '확인한 근황 시각'을 폰에 저장한다.
 */
type SeenEntry = { prayers: number; updateAt: string | null };
type SeenMap = Record<string, SeenEntry>;

const STORAGE_KEY = 'praywith.seen.v1';

/** 내가 누른 '기도했어요'는 새 소식에서 빼고 셈 */
function othersPrayed(item: PrayerItem) {
  return item.prayer_count - (item.prayed_by_me ? 1 : 0);
}

type ActivityState = {
  myRequests: PrayerItem[];
  prayedRequests: PrayerItem[];
  loading: boolean;
  error: string | null;
  /** 탭 배지에 쓰는 새 소식 수 */
  newCount: number;
  newPrayersFor: (item: PrayerItem) => number;
  hasNewUpdate: (item: PrayerItem) => boolean;
  markSeen: (item: PrayerItem) => void;
  refresh: () => Promise<void>;
};

const ActivityContext = createContext<ActivityState | null>(null);

export function ActivityProvider({ children }: { children: ReactNode }) {
  const [seen, setSeen] = useState<SeenMap>({});
  const seenRef = useRef<SeenMap>({});
  const [myRequests, setMyRequests] = useState<PrayerItem[]>([]);
  const [prayedRequests, setPrayedRequests] = useState<PrayerItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY).then((raw) => {
      if (!raw) return;
      try {
        const parsed = JSON.parse(raw) as SeenMap;
        seenRef.current = parsed;
        setSeen(parsed);
      } catch {
        // 저장된 값이 깨졌으면 무시하고 새로 시작
      }
    });
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    const [mine, prayed] = await Promise.all([
      supabase
        .from('prayer_feed')
        .select('*')
        .eq('is_mine', true)
        .order('created_at', { ascending: false })
        .limit(100),
      supabase
        .from('prayer_feed')
        .select('*')
        .eq('prayed_by_me', true)
        .eq('is_mine', false)
        .order('my_prayed_at', { ascending: false })
        .limit(100),
    ]);
    setError(mine.error?.message ?? prayed.error?.message ?? null);
    if (mine.data) setMyRequests(mine.data as PrayerItem[]);
    if (prayed.data) setPrayedRequests(prayed.data as PrayerItem[]);
    setLoading(false);
  }, []);

  // 앱을 처음 열 때와 다시 돌아올 때마다 새 소식 확인
  useEffect(() => {
    refresh();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refresh();
    });
    return () => sub.remove();
  }, [refresh]);

  const newPrayersFor = useCallback(
    (item: PrayerItem) => Math.max(0, othersPrayed(item) - (seen[item.id]?.prayers ?? 0)),
    [seen],
  );

  const hasNewUpdate = useCallback(
    (item: PrayerItem) => {
      if (!item.last_update_at) return false;
      const since = seen[item.id]?.updateAt ?? item.my_prayed_at;
      return !since || new Date(item.last_update_at) > new Date(since);
    },
    [seen],
  );

  const markSeen = useCallback((item: PrayerItem) => {
    const prev = seenRef.current[item.id];
    const next: SeenEntry = { prayers: othersPrayed(item), updateAt: item.last_update_at };
    if (prev && prev.prayers === next.prayers && prev.updateAt === next.updateAt) return;
    const updated = { ...seenRef.current, [item.id]: next };
    seenRef.current = updated;
    setSeen(updated);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
  }, []);

  const newCount = useMemo(
    () =>
      myRequests.reduce((sum, item) => sum + newPrayersFor(item), 0) +
      prayedRequests.filter(hasNewUpdate).length,
    [myRequests, prayedRequests, newPrayersFor, hasNewUpdate],
  );

  const value = useMemo(
    () => ({
      myRequests,
      prayedRequests,
      loading,
      error,
      newCount,
      newPrayersFor,
      hasNewUpdate,
      markSeen,
      refresh,
    }),
    [myRequests, prayedRequests, loading, error, newCount, newPrayersFor, hasNewUpdate, markSeen, refresh],
  );

  return <ActivityContext.Provider value={value}>{children}</ActivityContext.Provider>;
}

export function useActivity() {
  const value = useContext(ActivityContext);
  if (!value) throw new Error('useActivity must be used inside ActivityProvider');
  return value;
}
