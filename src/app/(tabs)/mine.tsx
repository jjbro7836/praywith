import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PrayerCard } from '../../components/PrayerCard';
import { useActivity } from '../../lib/activity';
import { t } from '../../lib/i18n';
import { colors } from '../../lib/theme';
import type { PrayerItem } from '../../lib/types';

type Segment = 'mine' | 'prayed';

/** 내 기도: 내가 올린 기도제목(새로 기도해준 사람 수)과 내가 기도한 기도제목(새 근황) */
export default function MyPrayersScreen() {
  const activity = useActivity();
  const [segment, setSegment] = useState<Segment>('mine');
  const { refresh } = activity;

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const data = segment === 'mine' ? activity.myRequests : activity.prayedRequests;

  const badgeFor = (item: PrayerItem) => {
    if (segment === 'mine') {
      const n = activity.newPrayersFor(item);
      return n > 0 ? t.newPrayers(n) : null;
    }
    return activity.hasNewUpdate(item) ? t.newUpdate : null;
  };

  const newMine = activity.myRequests.some((i) => activity.newPrayersFor(i) > 0);
  const newPrayed = activity.prayedRequests.some(activity.hasNewUpdate);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <FlatList
        data={data}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={activity.loading} onRefresh={refresh} />}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text style={styles.title}>{t.mineTitle}</Text>
            <View style={styles.segments}>
              <SegmentButton
                label={t.mySegment}
                active={segment === 'mine'}
                dot={newMine}
                onPress={() => setSegment('mine')}
              />
              <SegmentButton
                label={t.prayedSegment}
                active={segment === 'prayed'}
                dot={newPrayed}
                onPress={() => setSegment('prayed')}
              />
            </View>
            {activity.error && <Text style={styles.error}>{`${t.loadError}\n(${activity.error})`}</Text>}
          </View>
        }
        ListEmptyComponent={
          activity.loading ? undefined : (
            <Text style={styles.empty}>{segment === 'mine' ? t.myEmpty : t.prayedEmpty}</Text>
          )
        }
        renderItem={({ item }) => <PrayerCard item={item} badge={badgeFor(item)} />}
      />
    </SafeAreaView>
  );
}

function SegmentButton(props: { label: string; active: boolean; dot: boolean; onPress: () => void }) {
  return (
    <Pressable style={[styles.segment, props.active && styles.segmentOn]} onPress={props.onPress}>
      <Text style={[styles.segmentText, props.active && styles.segmentTextOn]}>{props.label}</Text>
      {props.dot && <View style={styles.dot} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  list: { padding: 16, gap: 12 },
  header: { gap: 12, marginBottom: 4 },
  title: { fontSize: 30, fontWeight: '800', color: colors.text, letterSpacing: -0.5 },
  segments: { flexDirection: 'row', gap: 8 },
  segment: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.card,
  },
  segmentOn: { backgroundColor: colors.text },
  segmentText: { fontSize: 14, fontWeight: '600', color: colors.muted },
  segmentTextOn: { color: '#FFFFFF' },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: colors.newText },
  error: { color: colors.danger, fontSize: 13 },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 40, lineHeight: 22 },
});
