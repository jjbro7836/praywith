import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { ConnectButton } from '../components/ConnectButton';
import { PersonRow } from '../components/PersonRow';
import { t } from '../lib/i18n';
import { removeConnection } from '../lib/people';
import { useMyProfile } from '../lib/profile';
import { colors } from '../lib/theme';
import type { ConnectionState } from '../lib/types';

type Segment = 'connected' | 'received' | 'sent';

/** 내 연결: 연결된 사람, 받은 요청(수락·거절), 보낸 요청(취소) */
export default function ConnectionsScreen() {
  const { connections, refresh, receivedCount } = useMyProfile();
  const [segment, setSegment] = useState<Segment>(receivedCount > 0 ? 'received' : 'connected');
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    setLoading(true);
    await refresh();
    setLoading(false);
  }, [refresh]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  const data = connections.filter((c) => c.state === segment);
  const counts = {
    connected: connections.filter((c) => c.state === 'connected').length,
    received: receivedCount,
    sent: connections.filter((c) => c.state === 'sent').length,
  };

  const decline = async (userId: string) => {
    const { error } = await removeConnection(userId);
    if (error) Alert.alert(t.postError, error.message);
    refresh();
  };

  const segments: { key: Segment; label: string }[] = [
    { key: 'connected', label: t.connected },
    { key: 'received', label: t.receivedRequests },
    { key: 'sent', label: t.sentRequests },
  ];
  const emptyText = segment === 'connected' ? t.connectionsEmpty : segment === 'received' ? t.requestsEmpty : t.sentEmpty;

  return (
    <FlatList
      style={styles.safe}
      contentContainerStyle={styles.list}
      data={data}
      keyExtractor={(c) => c.user_id}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={reload} />}
      ListHeaderComponent={
        <View style={styles.segments}>
          {segments.map((s) => (
            <Pressable
              key={s.key}
              style={[styles.segment, segment === s.key && styles.segmentOn]}
              onPress={() => setSegment(s.key)}
            >
              <Text style={[styles.segmentText, segment === s.key && styles.segmentTextOn]}>
                {s.label} {counts[s.key] > 0 ? counts[s.key] : ''}
              </Text>
            </Pressable>
          ))}
        </View>
      }
      ListEmptyComponent={<Text style={styles.empty}>{emptyText}</Text>}
      renderItem={({ item }) => (
        <View style={styles.card}>
          <PersonRow
            userId={item.user_id}
            name={item.display_name}
            avatarUrl={item.avatar_url}
            sub={item.bio}
            right={
              <View style={styles.actions}>
                {item.state === 'received' && (
                  <Pressable onPress={() => decline(item.user_id)} hitSlop={8}>
                    <Text style={styles.decline}>{t.decline}</Text>
                  </Pressable>
                )}
                <ConnectButton
                  small
                  userId={item.user_id}
                  name={item.display_name ?? t.someone}
                  state={item.state as ConnectionState}
                  onChange={() => refresh()}
                />
              </View>
            }
          />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  list: { padding: 16, gap: 10 },
  segments: { flexDirection: 'row', gap: 8, marginBottom: 6 },
  segment: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: colors.card },
  segmentOn: { backgroundColor: colors.text },
  segmentText: { fontSize: 14, fontWeight: '600', color: colors.muted },
  segmentTextOn: { color: '#FFFFFF' },
  empty: { fontSize: 15, color: colors.muted, textAlign: 'center', marginTop: 40 },
  card: { backgroundColor: colors.card, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 4 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  decline: { fontSize: 14, color: colors.muted, fontWeight: '600' },
});
