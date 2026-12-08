import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrayerCard } from '../../components/PrayerCard';
import { useActivity } from '../../lib/activity';
import { t } from '../../lib/i18n';
import { setPrayed } from '../../lib/prayers';
import { useSession } from '../../lib/session';
import { supabase } from '../../lib/supabase';
import { colors } from '../../lib/theme';
import type { PrayerItem } from '../../lib/types';

export default function PrayerFeedScreen() {
  const session = useSession();
  const activity = useActivity();
  const [items, setItems] = useState<PrayerItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setRefreshing(true);
    const { data, error } = await supabase
      .from('prayer_feed')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(50);
    setLoadError(error ? error.message : null);
    if (data) setItems(data as PrayerItem[]);
    setRefreshing(false);
    setLoaded(true);
  }, []);

  // 이 탭으로 돌아올 때마다 (올리기·상세 화면에서 돌아올 때 포함) 새로 불러옴
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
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
            <Text style={styles.title}>{t.appName}</Text>
            <Text style={styles.tagline}>{t.tagline}</Text>
            {activity.newCount > 0 && (
              <Pressable style={styles.newBanner} onPress={() => router.navigate('/mine')}>
                <Text style={styles.newBannerText}>{t.newActivity(activity.newCount)}</Text>
              </Pressable>
            )}
            <Pressable style={styles.composer} onPress={() => router.push('/write')}>
              <Text style={styles.composerText}>{t.placeholder}</Text>
            </Pressable>
            {loadError && <Text style={styles.error}>{`${t.loadError}\n(${loadError})`}</Text>}
          </View>
        }
        ListEmptyComponent={loaded && !loadError ? <Text style={styles.empty}>{t.empty}</Text> : undefined}
        renderItem={({ item }) => <PrayerCard item={item} onTogglePray={togglePray} />}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  list: { padding: 16, gap: 12 },
  header: { gap: 12, marginBottom: 4 },
  title: { fontSize: 28, fontWeight: '700', color: colors.text },
  tagline: { fontSize: 15, color: colors.muted, marginTop: -8 },
  newBanner: { backgroundColor: colors.newBg, borderRadius: 12, padding: 12 },
  newBannerText: { color: colors.newText, fontWeight: '600', fontSize: 14 },
  composer: { backgroundColor: colors.card, borderRadius: 16, padding: 16 },
  composerText: { fontSize: 16, color: colors.placeholder },
  error: { color: colors.danger, fontSize: 13 },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 40, lineHeight: 22 },
});
