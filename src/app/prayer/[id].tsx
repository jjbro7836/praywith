import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Avatar } from '../../components/Avatar';
import { authorLabel, avatarName, canOpenAuthor, openAuthor } from '../../components/PrayerCard';
import { PrayButton } from '../../components/PrayButton';
import { useActivity } from '../../lib/activity';
import { formatDate, formatDay, t } from '../../lib/i18n';
import { setPrayed, setPrayerMessage } from '../../lib/prayers';
import { useSession } from '../../lib/session';
import { supabase } from '../../lib/supabase';
import { cardShadow, colors } from '../../lib/theme';
import type { PrayerItem, PrayerMessage, PrayerUpdate } from '../../lib/types';

const MAX_MESSAGE = 300;
const MAX_UPDATE = 2000;

/** 기도제목 상세: 근황, 응답됨, 한마디, 수정·삭제. 주소: /prayer/<id> */
export default function PrayerDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const session = useSession();
  const activity = useActivity();
  const { markSeen } = activity;

  const [item, setItem] = useState<PrayerItem | null>(null);
  const [updates, setUpdates] = useState<PrayerUpdate[]>([]);
  const [messages, setMessages] = useState<PrayerMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [messageDraft, setMessageDraft] = useState('');
  const [editingMessage, setEditingMessage] = useState(false);
  const [updateDraft, setUpdateDraft] = useState('');

  const load = useCallback(async () => {
    if (!id) return;
    const [feed, ups, msgs] = await Promise.all([
      supabase.from('prayer_feed').select('*').eq('id', id).maybeSingle(),
      supabase
        .from('prayer_updates')
        .select('id, request_id, content, created_at')
        .eq('request_id', id)
        .order('created_at', { ascending: true }),
      supabase
        .from('prayer_messages')
        .select('*')
        .eq('request_id', id)
        .order('created_at', { ascending: false }),
    ]);
    setError(feed.error?.message ?? ups.error?.message ?? msgs.error?.message ?? null);
    const next = (feed.data as PrayerItem | null) ?? null;
    setItem(next);
    if (ups.data) setUpdates(ups.data as PrayerUpdate[]);
    if (msgs.data) setMessages(msgs.data as PrayerMessage[]);
    if (next) {
      setMessageDraft(next.my_message ?? '');
      setEditingMessage(next.prayed_by_me && !next.my_message);
    }
    setLoading(false);
  }, [id]);

  // 수정 화면에서 돌아올 때도 새로 불러옴
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  // 이 화면을 봤으면 '새 소식' 표시를 지움
  useEffect(() => {
    if (item) markSeen(item);
  }, [item, markSeen]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  /** 서버에 저장하고 화면·'내 기도' 목록을 새로 고침 */
  const run = async (action: () => PromiseLike<{ error: { message: string } | null }>) => {
    if (busy) return false;
    setBusy(true);
    const { error: actionError } = await action();
    setBusy(false);
    if (actionError) {
      Alert.alert(t.postError, actionError.message);
      return false;
    }
    await load();
    activity.refresh();
    return true;
  };

  if (loading) return <ActivityIndicator style={styles.loading} />;
  if (!item) {
    return (
      <View style={styles.centered}>
        <Text style={styles.muted}>{error ? `${t.loadError}\n(${error})` : t.notFound}</Text>
      </View>
    );
  }

  const userId = session.user.id;

  const togglePray = () => {
    const next = !item.prayed_by_me;
    const doIt = () => run(() => setPrayed(item.id, userId, next));
    // 한마디를 남겼는데 취소하면 한마디도 같이 사라지므로 확인
    if (!next && item.my_message) {
      Alert.alert(t.messageDelete, item.my_message, [
        { text: t.cancel, style: 'cancel' },
        { text: t.delete, style: 'destructive', onPress: doIt },
      ]);
    } else {
      doIt();
    }
  };

  const saveMessage = async () => {
    const text = messageDraft.trim();
    if (!text) return;
    const ok = await run(() => setPrayerMessage(item.id, userId, text));
    if (ok) setEditingMessage(false);
  };

  const removeMessage = () => run(() => setPrayerMessage(item.id, userId, null));

  const addUpdate = async () => {
    const content = updateDraft.trim();
    if (!content) return;
    const ok = await run(() => supabase.from('prayer_updates').insert({ request_id: item.id, content }));
    if (ok) setUpdateDraft('');
  };

  const deleteUpdate = (update: PrayerUpdate) => {
    Alert.alert(t.deleteUpdateConfirm, update.content, [
      { text: t.cancel, style: 'cancel' },
      {
        text: t.delete,
        style: 'destructive',
        onPress: () => run(() => supabase.from('prayer_updates').delete().eq('id', update.id)),
      },
    ]);
  };

  const toggleAnswered = () =>
    run(() =>
      supabase
        .from('prayer_requests')
        .update({ answered_at: item.answered_at ? null : new Date().toISOString() })
        .eq('id', item.id),
    );

  const deleteRequest = () => {
    Alert.alert(t.deleteConfirmTitle, t.deleteConfirmBody, [
      { text: t.cancel, style: 'cancel' },
      {
        text: t.delete,
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          const { error: deleteError } = await supabase.from('prayer_requests').delete().eq('id', item.id);
          setBusy(false);
          if (deleteError) {
            Alert.alert(t.postError, deleteError.message);
            return;
          }
          activity.refresh();
          router.back();
        },
      },
    ]);
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
    >
      {item.is_mine && (
        <Stack.Screen
          options={{
            headerRight: () => (
              <Pressable onPress={() => router.push({ pathname: '/write', params: { id: item.id } })} hitSlop={8}>
                <Text style={styles.headerAction}>{t.edit}</Text>
              </Pressable>
            ),
          }}
        />
      )}
      <ScrollView
        contentContainerStyle={styles.body}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} />}
      >
        {/* 기도제목 본문 */}
        <View style={styles.card}>
          <View style={styles.authorRow}>
            <Pressable onPress={openAuthor(item)} disabled={!canOpenAuthor(item)}>
              <Avatar name={avatarName(item)} size={40} />
            </Pressable>
            <View style={styles.authorBox}>
              <Text style={styles.authorBig} onPress={openAuthor(item)} suppressHighlighting>
                {authorLabel(item)}
              </Text>
              <Text style={styles.muted}>
                {formatDate(item.created_at)}
                {item.edited_at ? ` · ${t.edited}` : ''}
                {item.group_name ? `  ·  ${t.groupChip(item.group_name)}` : ''}
              </Text>
            </View>
          </View>
          {item.answered_at && (
            <Text style={styles.answered}>🙌 {t.answeredOn(formatDay(item.answered_at))}</Text>
          )}
          <Text style={styles.content} selectable>
            {item.content}
          </Text>
          <View style={styles.footer}>
            <Text style={styles.muted}>{t.prayerCount(item.prayer_count)}</Text>
            <PrayButton prayed={item.prayed_by_me} onPress={togglePray} />
          </View>
        </View>

        {/* 근황 */}
        {(updates.length > 0 || item.is_mine) && (
          <View style={styles.section}>
            <View>
              <View style={styles.titleRow}>
                <Text style={styles.sectionTitle}>{t.updatesTitle}</Text>
                <Text style={styles.tag}>{t.updatesTag}</Text>
              </View>
              <Text style={styles.muted}>{t.updatesHint}</Text>
            </View>
            {updates.map((u) => (
              <Pressable
                key={u.id}
                style={styles.update}
                onLongPress={item.is_mine ? () => deleteUpdate(u) : undefined}
              >
                <Text style={styles.muted}>{formatDate(u.created_at)}</Text>
                <Text style={styles.updateText} selectable>
                  {u.content}
                </Text>
              </Pressable>
            ))}
            {item.is_mine && (
              <View style={styles.inputCard}>
                <TextInput
                  style={styles.input}
                  placeholder={t.updatePlaceholder}
                  placeholderTextColor={colors.placeholder}
                  value={updateDraft}
                  onChangeText={setUpdateDraft}
                  multiline
                  maxLength={MAX_UPDATE}
                />
                <Pressable
                  style={[styles.smallButton, (!updateDraft.trim() || busy) && styles.disabled]}
                  onPress={addUpdate}
                  disabled={!updateDraft.trim() || busy}
                >
                  <Text style={styles.smallButtonText}>{t.addUpdate}</Text>
                </Pressable>
              </View>
            )}
          </View>
        )}

        {/* 글쓴이 메뉴: 응답됨, 삭제 */}
        {item.is_mine && (
          <View style={styles.ownerRow}>
            <Pressable
              style={[styles.outlineButton, item.answered_at ? null : styles.answeredButton]}
              onPress={toggleAnswered}
              disabled={busy}
            >
              <Text style={[styles.outlineText, !item.answered_at && styles.answeredButtonText]}>
                {item.answered_at ? t.unmarkAnswered : t.markAnswered}
              </Text>
            </Pressable>
            <Pressable style={styles.outlineButton} onPress={deleteRequest} disabled={busy}>
              <Text style={[styles.outlineText, styles.dangerText]}>{t.delete}</Text>
            </Pressable>
          </View>
        )}

        {/* 한마디 */}
        <View style={styles.section}>
          <View>
            <Text style={styles.sectionTitle}>{t.messagesTitle}</Text>
            <Text style={styles.muted}>{t.messagesHint}</Text>
          </View>
          {!item.is_mine && !item.prayed_by_me && <Text style={styles.muted}>{t.prayFirst}</Text>}
          {item.prayed_by_me && editingMessage && (
            <View style={styles.inputCard}>
              <TextInput
                style={styles.input}
                placeholder={t.messagePlaceholder}
                placeholderTextColor={colors.placeholder}
                value={messageDraft}
                onChangeText={setMessageDraft}
                multiline
                maxLength={MAX_MESSAGE}
              />
              <View style={styles.inputActions}>
                {item.my_message && (
                  <Pressable
                    onPress={() => {
                      setMessageDraft(item.my_message ?? '');
                      setEditingMessage(false);
                    }}
                    hitSlop={8}
                  >
                    <Text style={styles.muted}>{t.cancel}</Text>
                  </Pressable>
                )}
                <Pressable
                  style={[styles.smallButton, (!messageDraft.trim() || busy) && styles.disabled]}
                  onPress={saveMessage}
                  disabled={!messageDraft.trim() || busy}
                >
                  <Text style={styles.smallButtonText}>{t.messageSend}</Text>
                </Pressable>
              </View>
            </View>
          )}
          {messages.length === 0 && !(item.prayed_by_me && editingMessage) && (
            <Text style={styles.muted}>{t.noMessages}</Text>
          )}
          {messages.map((m) => (
            <View key={m.user_id} style={styles.message}>
              <Pressable
                style={styles.authorRow}
                disabled={m.is_mine}
                onPress={() => router.push({ pathname: '/user/[id]', params: { id: m.user_id } })}
              >
                <Avatar name={m.author_name} size={28} />
                <Text style={styles.author}>
                  {m.is_mine ? t.me : m.author_name || t.someone}
                  <Text style={styles.muted}>{'  ·  ' + formatDate(m.updated_at)}</Text>
                </Text>
              </Pressable>
              <Text style={styles.messageText} selectable>
                {m.message}
              </Text>
              {m.is_mine && !editingMessage && (
                <View style={styles.inputActions}>
                  <Pressable onPress={() => setEditingMessage(true)} hitSlop={8}>
                    <Text style={styles.link}>{t.messageEdit}</Text>
                  </Pressable>
                  <Pressable onPress={removeMessage} hitSlop={8} disabled={busy}>
                    <Text style={[styles.link, styles.dangerText]}>{t.messageDelete}</Text>
                  </Pressable>
                </View>
              )}
            </View>
          ))}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  loading: { marginTop: 40 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  body: { padding: 16, gap: 20, paddingBottom: 48 },
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 18, gap: 14, ...cardShadow },
  authorRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  authorBox: { flex: 1, gap: 1 },
  authorBig: { fontSize: 16, fontWeight: '700', color: colors.text },
  author: { fontSize: 14, fontWeight: '600', color: colors.text },
  content: { fontSize: 17, lineHeight: 27, color: colors.text },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  muted: { fontSize: 13, color: colors.muted, fontWeight: '400', lineHeight: 19 },
  answered: {
    alignSelf: 'flex-start',
    backgroundColor: colors.answeredBg,
    color: colors.answered,
    fontWeight: '600',
    fontSize: 13,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: 'hidden',
  },
  section: { gap: 10 },
  sectionTitle: { fontSize: 17, fontWeight: '800', color: colors.text },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  tag: {
    backgroundColor: '#EDF2FF',
    color: colors.primary,
    fontSize: 11,
    fontWeight: '700',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    overflow: 'hidden',
  },
  update: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: 14,
    gap: 4,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
  },
  updateText: { fontSize: 15, lineHeight: 22, color: colors.text },
  inputCard: { backgroundColor: colors.card, borderRadius: 12, padding: 12, gap: 10 },
  input: { minHeight: 60, fontSize: 15, lineHeight: 22, color: colors.text, textAlignVertical: 'top' },
  inputActions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 16 },
  smallButton: {
    alignSelf: 'flex-end',
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  smallButtonText: { color: '#FFFFFF', fontWeight: '600', fontSize: 14 },
  disabled: { opacity: 0.4 },
  ownerRow: { flexDirection: 'row', gap: 10 },
  outlineButton: {
    flex: 1,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    paddingVertical: 12,
    borderRadius: 12,
  },
  outlineText: { fontWeight: '600', fontSize: 14, color: colors.muted },
  answeredButton: { borderColor: colors.answered, backgroundColor: colors.answeredBg },
  answeredButtonText: { color: colors.answered },
  dangerText: { color: colors.danger },
  message: { backgroundColor: colors.card, borderRadius: 14, padding: 14, gap: 8, ...cardShadow },
  messageText: { fontSize: 15, lineHeight: 22, color: colors.text },
  link: { fontSize: 13, color: colors.primary, fontWeight: '600' },
  headerAction: { color: colors.primary, fontSize: 16, fontWeight: '600' },
});
