import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '../components/Avatar';
import { Chips } from '../components/Chips';
import { formatDate, t } from '../lib/i18n';
import { useMessages } from '../lib/messages';
import { registerForPush } from '../lib/push';
import { colors } from '../lib/theme';
import type { DmThread } from '../lib/types';

/** 메시지: 대화 목록 | 받은 메시지 요청 */
export default function MessagesScreen() {
  const { chats, requests, refresh } = useMessages();
  const [tab, setTab] = useState<'chats' | 'requests'>('chats');
  const [refreshing, setRefreshing] = useState(false);

  const reload = useCallback(async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  }, [refresh]);

  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh]),
  );

  // 메시지를 처음 쓰기 시작할 때 알림 허락을 물어봄
  useEffect(() => {
    registerForPush();
  }, []);

  const data = tab === 'chats' ? chats : requests;

  return (
    <FlatList
      style={styles.safe}
      contentContainerStyle={styles.list}
      data={data}
      keyExtractor={(th) => th.id}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={reload} />}
      ListHeaderComponent={
        <View style={styles.header}>
          <Chips
            chips={[
              { key: 'chats', label: t.messagesTab },
              { key: 'requests', label: t.requestsTab(requests.length) },
            ]}
            selected={tab}
            onSelect={(v) => setTab(v as 'chats' | 'requests')}
          />
          <Text style={styles.hint}>{tab === 'chats' ? t.dmWhoCanHint : t.dmRequestsHint}</Text>
        </View>
      }
      ListEmptyComponent={
        <Text style={styles.empty}>{tab === 'chats' ? t.messagesEmpty : t.dmRequestsEmpty}</Text>
      }
      renderItem={({ item }) => <ThreadRow item={item} />}
    />
  );
}

function ThreadRow({ item }: { item: DmThread }) {
  const unread = item.unread_count > 0 && !item.is_incoming_request;
  const preview = `${item.last_is_mine ? `${t.you}: ` : ''}${item.last_message ?? ''}`;
  return (
    <Pressable style={styles.row} onPress={() => router.push({ pathname: '/dm/[id]', params: { id: item.id } })}>
      <Avatar uri={item.other_avatar_url} size={50} />
      <View style={styles.texts}>
        <View style={styles.topLine}>
          <Text style={styles.name} numberOfLines={1}>
            {item.other_name || t.someone}
          </Text>
          {item.last_message_at && <Text style={styles.time}>{formatDate(item.last_message_at)}</Text>}
        </View>
        <View style={styles.topLine}>
          <Text style={[styles.preview, unread && styles.previewUnread]} numberOfLines={1}>
            {item.is_outgoing_request ? `${t.requestSentBadge} · ` : ''}
            {preview}
          </Text>
          {unread && (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{item.unread_count > 99 ? '99+' : item.unread_count}</Text>
            </View>
          )}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  list: { padding: 16, gap: 4, flexGrow: 1 },
  header: { gap: 10, marginBottom: 8 },
  hint: { fontSize: 12, color: colors.muted, lineHeight: 18 },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 40, lineHeight: 22 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    paddingHorizontal: 12,
    backgroundColor: colors.card,
    borderRadius: 14,
    marginBottom: 6,
  },
  texts: { flex: 1, gap: 3 },
  topLine: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  name: { flex: 1, fontSize: 16, fontWeight: '700', color: colors.text },
  time: { fontSize: 12, color: colors.muted },
  preview: { flex: 1, fontSize: 14, color: colors.muted },
  previewUnread: { color: colors.text, fontWeight: '600' },
  badge: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 6,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
});
