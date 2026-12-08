import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { deviceLanguageTag, formatDate, t } from '../lib/i18n';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { useAnonymousSession } from '../lib/useAnonymousSession';

type PrayerItem = {
  id: string;
  content: string;
  is_anonymous: boolean;
  is_mine: boolean;
  author_name: string | null;
  prayer_count: number;
  prayed_by_me: boolean;
  created_at: string;
};

const MAX_LENGTH = 2000;

export default function PrayerFeedScreen() {
  const { session, error: authError, loading: authLoading, retry } = useAnonymousSession();
  const [items, setItems] = useState<PrayerItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [hideName, setHideName] = useState(false);
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState<string | null>(null);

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
  }, []);

  useEffect(() => {
    if (session) load();
  }, [session, load]);

  const submit = async () => {
    const content = draft.trim();
    if (!content || posting) return;
    setPosting(true);
    setPostError(null);
    const { error } = await supabase
      .from('prayer_requests')
      .insert({ content, language: deviceLanguageTag, is_anonymous: hideName });
    setPosting(false);
    if (error) {
      setPostError(error.message);
      return;
    }
    setDraft('');
    setHideName(false);
    load();
  };

  const togglePray = async (item: PrayerItem) => {
    if (!session) return;
    const next = !item.prayed_by_me;
    // 화면 먼저 바꾸고(빠른 반응) 서버에 저장
    setItems((prev) =>
      prev.map((p) =>
        p.id === item.id
          ? { ...p, prayed_by_me: next, prayer_count: p.prayer_count + (next ? 1 : -1) }
          : p,
      ),
    );
    const { error } = next
      ? await supabase.from('prayers').insert({ request_id: item.id })
      : await supabase
          .from('prayers')
          .delete()
          .eq('request_id', item.id)
          .eq('user_id', session.user.id);
    if (error) load();
  };

  if (!isSupabaseConfigured) {
    return <Centered text={t.notConfigured} />;
  }
  if (authLoading) {
    return <Centered text={t.signingIn} spinner />;
  }
  if (authError || !session) {
    return <Centered text={authError ?? ''} actionLabel={t.retry} onAction={retry} />;
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}
          ListHeaderComponent={
            <View>
              <Text style={styles.title}>{t.appName}</Text>
              <Text style={styles.tagline}>{t.tagline}</Text>
              <View style={styles.composer}>
                <TextInput
                  style={styles.input}
                  placeholder={t.placeholder}
                  placeholderTextColor="#9AA0A6"
                  value={draft}
                  onChangeText={setDraft}
                  multiline
                  maxLength={MAX_LENGTH}
                />
                <View style={styles.composerRow}>
                  <View style={styles.switchRow}>
                    <Switch value={hideName} onValueChange={setHideName} />
                    <Text style={styles.muted}>{t.anonymous}</Text>
                  </View>
                  <Pressable
                    style={[styles.button, (!draft.trim() || posting) && styles.buttonDisabled]}
                    onPress={submit}
                    disabled={!draft.trim() || posting}
                  >
                    <Text style={styles.buttonText}>{posting ? t.posting : t.post}</Text>
                  </Pressable>
                </View>
                {postError && <Text style={styles.error}>{`${t.postError}\n(${postError})`}</Text>}
              </View>
              {loadError && <Text style={styles.error}>{`${t.loadError}\n(${loadError})`}</Text>}
            </View>
          }
          ListEmptyComponent={
            !refreshing ? <Text style={styles.empty}>{t.empty}</Text> : undefined
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <Text style={styles.author}>
                {item.is_mine ? t.me : item.is_anonymous ? t.someone : item.author_name ?? t.someone}
                <Text style={styles.muted}>{'  ·  ' + formatDate(item.created_at)}</Text>
              </Text>
              <Text style={styles.content}>{item.content}</Text>
              <View style={styles.cardFooter}>
                <Text style={styles.muted}>{t.prayerCount(item.prayer_count)}</Text>
                <Pressable
                  style={[styles.prayButton, item.prayed_by_me && styles.prayButtonOn]}
                  onPress={() => togglePray(item)}
                >
                  <Text style={[styles.prayText, item.prayed_by_me && styles.prayTextOn]}>
                    🙏 {item.prayed_by_me ? t.prayed : t.pray}
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
        />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Centered(props: {
  text: string;
  spinner?: boolean;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <SafeAreaView style={[styles.safe, styles.centered]}>
      {props.spinner && <ActivityIndicator />}
      <Text style={[styles.muted, styles.centerText]}>{props.text}</Text>
      {props.actionLabel && (
        <Pressable style={styles.button} onPress={props.onAction}>
          <Text style={styles.buttonText}>{props.actionLabel}</Text>
        </Pressable>
      )}
    </SafeAreaView>
  );
}

const PRIMARY = '#3B5BDB';

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safe: { flex: 1, backgroundColor: '#F7F7F5' },
  centered: { alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
  centerText: { textAlign: 'center' },
  list: { padding: 16, gap: 12 },
  title: { fontSize: 28, fontWeight: '700', color: '#1F2328' },
  tagline: { fontSize: 15, color: '#5F6368', marginBottom: 16 },
  composer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    gap: 10,
    marginBottom: 8,
  },
  input: { minHeight: 80, fontSize: 16, color: '#1F2328', textAlignVertical: 'top' },
  composerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  button: { backgroundColor: PRIMARY, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999 },
  buttonDisabled: { opacity: 0.4 },
  buttonText: { color: '#FFFFFF', fontWeight: '600', fontSize: 15 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 16, gap: 10 },
  author: { fontSize: 14, fontWeight: '600', color: '#1F2328' },
  content: { fontSize: 16, lineHeight: 24, color: '#1F2328' },
  cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  prayButton: {
    borderWidth: 1,
    borderColor: PRIMARY,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  prayButtonOn: { backgroundColor: PRIMARY },
  prayText: { color: PRIMARY, fontWeight: '600' },
  prayTextOn: { color: '#FFFFFF' },
  muted: { fontSize: 13, color: '#5F6368', fontWeight: '400' },
  error: { color: '#C92A2A', fontSize: 13 },
  empty: { textAlign: 'center', color: '#5F6368', marginTop: 40, lineHeight: 22 },
});
