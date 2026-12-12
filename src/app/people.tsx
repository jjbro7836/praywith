import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { ConnectButton } from '../components/ConnectButton';
import { PersonRow } from '../components/PersonRow';
import { t } from '../lib/i18n';
import { loadSuggestions } from '../lib/people';
import { useMyProfile } from '../lib/profile';
import { colors } from '../lib/theme';
import type { ConnectionState, Suggestion } from '../lib/types';

/** 같은 교회·선교회에 같은 시기 다닌 사람 추천 */
export default function PeopleScreen() {
  const { churches } = useMyProfile();
  const [items, setItems] = useState<Suggestion[]>([]);
  const [states, setStates] = useState<Record<string, ConnectionState | null>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const { suggestions, error: loadError } = await loadSuggestions();
    setItems(suggestions);
    setStates({});
    setError(loadError?.message ?? null);
    setLoading(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  return (
    <FlatList
      style={styles.safe}
      contentContainerStyle={styles.list}
      data={items}
      keyExtractor={(s) => s.user_id}
      refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
      ListHeaderComponent={<Text style={styles.hint}>{t.peopleHint}</Text>}
      ListEmptyComponent={
        loading ? undefined : (
          <Text style={styles.empty}>
            {error ? `${t.loadError}\n(${error})` : churches.length === 0 ? t.peopleNoChurch : t.peopleEmpty}
          </Text>
        )
      }
      renderItem={({ item }) => (
        <View style={styles.card}>
          <PersonRow
            userId={item.user_id}
            name={item.display_name}
            avatarUrl={item.avatar_url}
            sub={t.overlapReason(item.church_name, item.department, item.overlap_start, item.overlap_end)}
            right={
              <ConnectButton
                small
                userId={item.user_id}
                name={item.display_name}
                state={states[item.user_id] ?? null}
                onChange={(next) => setStates((s) => ({ ...s, [item.user_id]: next }))}
              />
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
  hint: { fontSize: 13, color: colors.muted, lineHeight: 19, marginBottom: 4 },
  empty: { fontSize: 15, color: colors.muted, textAlign: 'center', marginTop: 40, lineHeight: 22 },
  card: { backgroundColor: colors.card, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 4 },
});
