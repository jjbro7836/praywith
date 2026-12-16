import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Chips } from '../../components/Chips';
import { MessagesButton } from '../../components/MessagesButton';
import { PrayerCard } from '../../components/PrayerCard';
import { useActivity } from '../../lib/activity';
import { useGroups } from '../../lib/groups';
import { t } from '../../lib/i18n';
import { setPrayed } from '../../lib/prayers';
import { useSession } from '../../lib/session';
import { supabase } from '../../lib/supabase';
import { colors } from '../../lib/theme';
import type { PrayerItem } from '../../lib/types';

export default function PrayerFeedScreen() {
  const session = useSession();
  const activity = useActivity();
  const { groups, loaded: groupsLoaded, refresh: refreshGroups } = useGroups();
  /** 'all' 또는 그룹 id */
  const [filter, setFilter] = useState('all');

  // 나간 그룹이 선택돼 있으면 전체로 되돌림
  useEffect(() => {
    if (groupsLoaded && filter !== 'all' && !groups.some((g) => g.id === filter)) setFilter('all');
  }, [groupsLoaded, groups, filter]);
  const [items, setItems] = useState<PrayerItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setRefreshing(true);
    let query = supabase.from('prayer_feed').select('*');
    if (filter !== 'all') query = query.eq('group_id', filter);
    const { data, error } = await query.order('created_at', { ascending: false }).limit(50);
    setLoadError(error ? error.message : null);
    if (data) setItems(data as PrayerItem[]);
    setRefreshing(false);
    setLoaded(true);
  }, [filter]);

  // 이 탭으로 돌아올 때마다 (올리기·상세 화면에서 돌아올 때 포함) 새로 불러옴
  useFocusEffect(
    useCallback(() => {
      load();
      refreshGroups();
    }, [load, refreshGroups]),
  );

  const togglePray = async (item: PrayerItem) => {
    const next = !item.prayed_by_me;
    // 화면 먼저 바꾸고(빠른 반응) 서버에 저장
    setItems((prev) =>
      prev.map((p) =>
        p.id === item.id
          ? { ...p, prayed_by_me: next, prayer_count: p.prayer_count + (next ? 1 : -1) }
          : p,
      ),
    );
    const { error } = await setPrayed(item.id, session.user.id, next);
    if (error) load();
    activity.refresh();
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <FlatList
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <Text style={styles.title}>{t.appName}</Text>
              <MessagesButton />
            </View>
            <Text style={styles.tagline}>{t.tagline}</Text>
            {activity.newCount > 0 && (
              <Pressable style={styles.newBanner} onPress={() => router.navigate('/mine')}>
                <Text style={styles.newBannerText}>{t.newActivity(activity.newCount)}</Text>
              </Pressable>
            )}
            {groups.length > 0 && (
              <Chips
                chips={[
                  { key: 'all', label: t.allFeed },
                  ...groups.map((g) => ({ key: g.id, label: t.groupChip(g.name) })),
                ]}
                selected={filter}
                onSelect={setFilter}
              />
            )}
            <Pressable
              style={styles.composer}
              onPress={() =>
                router.push(filter === 'all' ? '/write' : { pathname: '/write', params: { groupId: filter } })
              }
            >
              <Text style={styles.composerText}>{t.placeholder}</Text>
            </Pressable>
            {loadError && <Text style={styles.error}>{`${t.loadError}\n(${loadError})`}</Text>}
          </View>
        }
        ListEmptyComponent={loaded && !loadError ? <Text style={styles.empty}>{t.empty}</Text> : undefined}
        renderItem={({ item }) => (
          <PrayerCard item={item} onTogglePray={togglePray} hideGroup={filter !== 'all'} />
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  list: { padding: 16, gap: 12 },
  header: { gap: 12, marginBottom: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 30, fontWeight: '800', color: colors.text, letterSpacing: -0.5 },
  tagline: { fontSize: 15, color: colors.muted, marginTop: -8 },
  newBanner: { backgroundColor: colors.newBg, borderRadius: 12, padding: 12 },
  newBannerText: { color: colors.newText, fontWeight: '600', fontSize: 14 },
  composer: {
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
  composerText: { fontSize: 16, color: colors.placeholder },
  error: { color: colors.danger, fontSize: 13 },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 40, lineHeight: 22 },
});
