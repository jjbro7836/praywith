import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text } from 'react-native';

import { PersonRow } from '../components/PersonRow';
import { t } from '../lib/i18n';
import { loadBlocks, unblockUser, useMessages } from '../lib/messages';
import { colors } from '../lib/theme';
import type { BlockedUser } from '../lib/types';

/** 차단한 사람 목록과 차단 해제 */
export default function BlockedScreen() {
  const inbox = useMessages();
  const [items, setItems] = useState<BlockedUser[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { blocks } = await loadBlocks();
    setItems(blocks);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const unblock = async (userId: string) => {
    const { error } = await unblockUser(userId);
    if (error) {
      Alert.alert(t.postError, error.message);
      return;
    }
    setItems((prev) => prev.filter((b) => b.user_id !== userId));
    inbox.refresh();
  };

  return (
    <FlatList
      style={styles.safe}
      contentContainerStyle={styles.list}
      data={items}
      keyExtractor={(b) => b.user_id}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
      ListEmptyComponent={loading ? undefined : <Text style={styles.empty}>{t.blockedEmpty}</Text>}
      renderItem={({ item }) => (
        <PersonRow
          userId={item.user_id}
          name={item.display_name}
          avatarUrl={item.avatar_url}
          right={
            <Pressable style={styles.button} onPress={() => unblock(item.user_id)} hitSlop={6}>
              <Text style={styles.buttonText}>{t.unblock}</Text>
            </Pressable>
          }
        />
      )}
    />
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  list: { padding: 16 },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 40 },
  button: { borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 7 },
  buttonText: { fontSize: 13, fontWeight: '700', color: colors.text },
});
