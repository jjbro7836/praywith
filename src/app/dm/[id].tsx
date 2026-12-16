import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar } from '../../components/Avatar';
import { formatDate, t } from '../../lib/i18n';
import {
  acceptDmRequest,
  confirmBlock,
  declineDmRequest,
  dmErrorText,
  loadDmMessages,
  markDmRead,
  sendDm,
  useMessages,
} from '../../lib/messages';
import { setActiveThread } from '../../lib/push';
import { useSession } from '../../lib/session';
import { supabase } from '../../lib/supabase';
import { colors } from '../../lib/theme';
import type { DmMessage } from '../../lib/types';

type ThreadInfo = {
  id: string;
  status: 'active' | 'request';
  requester_id: string | null;
  otherId: string;
  otherName: string | null;
  otherAvatar: string | null;
};

const MAX_LENGTH = 2000;
const REQUEST_LIMIT = 3;

/** 1:1 대화방 */
export default function DmScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const session = useSession();
  const uid = session.user.id;
  const inbox = useMessages();
  const insets = useSafeAreaInsets();

  const [info, setInfo] = useState<ThreadInfo | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [messages, setMessages] = useState<DmMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const loadingMore = useRef(false);

  const addMessages = useCallback((incoming: DmMessage[]) => {
    setMessages((prev) => {
      const seen = new Set(prev.map((m) => m.id));
      const merged = [...prev, ...incoming.filter((m) => !seen.has(m.id))];
      return merged.sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
    });
  }, []);

  const loadInfo = useCallback(async () => {
    if (!id) return;
    const { data } = await supabase
      .from('dm_threads')
      .select('id, status, requester_id, user_low, user_high')
      .eq('id', id)
      .maybeSingle();
    if (!data) {
      setNotFound(true);
      return;
    }
    const otherId = data.user_low === uid ? data.user_high : data.user_low;
    const { data: p } = await supabase
      .from('profiles')
      .select('display_name, avatar_url')
      .eq('id', otherId)
      .maybeSingle();
    setInfo({
      id: data.id,
      status: data.status,
      requester_id: data.requester_id,
      otherId,
      otherName: p?.display_name ?? null,
      otherAvatar: p?.avatar_url ?? null,
    });
  }, [id, uid]);

  const loadFirst = useCallback(async () => {
    if (!id) return;
    const { messages: found } = await loadDmMessages(id);
    setMessages(found);
    setHasMore(found.length === 50);
    setLoading(false);
  }, [id]);

  const markRead = useCallback(async () => {
    if (!id) return;
    await markDmRead(id);
    inbox.refresh();
  }, [id, inbox.refresh]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    loadInfo();
    loadFirst().then(markRead);
  }, [loadInfo, loadFirst]); // eslint-disable-line react-hooks/exhaustive-deps

  // 새 메시지 실시간 수신
  useEffect(() => {
    if (!id) return;
    const channel = supabase
      .channel(`dm-${id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'dm_messages', filter: `thread_id=eq.${id}` },
        (payload) => {
          const msg = payload.new as DmMessage;
          addMessages([msg]);
          if (msg.sender_id !== uid) {
            markRead();
            // 상대가 답장해서 요청이 대화로 바뀌었을 수 있음
            loadInfo();
          }
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [id, uid, addMessages, markRead, loadInfo]);

  // 이 방을 보고 있는 동안에는 이 방 알림 배너를 띄우지 않음
  useFocusEffect(
    useCallback(() => {
      setActiveThread(id ?? null);
      return () => setActiveThread(null);
    }, [id]),
  );

  const loadMore = async () => {
    if (!id || !hasMore || loadingMore.current || messages.length === 0) return;
    loadingMore.current = true;
    const oldest = messages[messages.length - 1].created_at;
    const { messages: older } = await loadDmMessages(id, oldest);
    addMessages(older);
    setHasMore(older.length === 50);
    loadingMore.current = false;
  };

  const isIncomingRequest = info?.status === 'request' && info.requester_id !== uid;
  const isOutgoingRequest = info?.status === 'request' && info.requester_id === uid;
  const mySentCount = messages.filter((m) => m.sender_id === uid).length;
  const requestFull = isOutgoingRequest && mySentCount >= REQUEST_LIMIT;
  const name = info?.otherName || t.someone;

  const send = async () => {
    const body = text.trim();
    if (!id || !body || sending) return;
    setSending(true);
    const { message, error } = await sendDm(id, body);
    setSending(false);
    if (error || !message) {
      Alert.alert(t.postError, dmErrorText(error));
      return;
    }
    setText('');
    addMessages([message]);
    if (isIncomingRequest) loadInfo(); // 답장 = 수락
    inbox.refresh();
  };

  const accept = async () => {
    if (!id) return;
    const { error } = await acceptDmRequest(id);
    if (error) {
      Alert.alert(t.postError, error.message);
      return;
    }
    await loadInfo();
    inbox.refresh();
  };

  const decline = () => {
    if (!id) return;
    Alert.alert(t.declineDmConfirm, undefined, [
      { text: t.cancel, style: 'cancel' },
      {
        text: t.declineDm,
        style: 'destructive',
        onPress: async () => {
          const { error } = await declineDmRequest(id);
          if (error) {
            Alert.alert(t.postError, error.message);
            return;
          }
          inbox.refresh();
          router.back();
        },
      },
    ]);
  };

  const openReport = (messageId?: string) => {
    if (!info) return;
    router.push({
      pathname: '/report',
      params: { userId: info.otherId, name, ...(messageId ? { messageId } : {}) },
    });
  };

  const block = () => {
    if (!info) return;
    confirmBlock(info.otherId, name, () => {
      inbox.refresh();
      Alert.alert(t.blocked);
      router.back();
    });
  };

  const openMenu = () => {
    if (!info) return;
    Alert.alert(name, undefined, [
      {
        text: t.viewProfile,
        onPress: () => router.push({ pathname: '/user/[id]', params: { id: info.otherId } }),
      },
      { text: t.report, onPress: () => openReport() },
      { text: t.block, style: 'destructive', onPress: block },
      { text: t.cancel, style: 'cancel' },
    ]);
  };

  const onLongPress = (msg: DmMessage) => {
    if (msg.sender_id === uid) return;
    Alert.alert(t.reportMessage, msg.body.slice(0, 100), [
      { text: t.cancel, style: 'cancel' },
      { text: t.report, style: 'destructive', onPress: () => openReport(msg.id) },
    ]);
  };

  if (notFound) {
    return (
      <View style={styles.centered}>
        <Stack.Screen options={{ title: '' }} />
        <Text style={styles.muted}>{t.loadError}</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? insets.top + 44 : 0}
    >
      <Stack.Screen
        options={{
          headerTitle: () => (
            <Pressable
              style={styles.headerTitle}
              onPress={() => info && router.push({ pathname: '/user/[id]', params: { id: info.otherId } })}
              hitSlop={6}
            >
              <Avatar uri={info?.otherAvatar} size={28} />
              <Text style={styles.headerName} numberOfLines={1}>
                {info ? name : ''}
              </Text>
            </Pressable>
          ),
          headerRight: () => (
            <Pressable onPress={openMenu} hitSlop={10} accessibilityLabel={t.more}>
              <Ionicons name="ellipsis-horizontal" size={22} color={colors.text} />
            </Pressable>
          ),
        }}
      />

      {isIncomingRequest && (
        <View style={styles.requestBox}>
          <Text style={styles.requestTitle}>{t.incomingRequestTitle(name)}</Text>
          <Text style={styles.requestBody}>{t.incomingRequestBody}</Text>
          <View style={styles.requestButtons}>
            <Pressable style={[styles.reqButton, styles.reqPrimary]} onPress={accept}>
              <Text style={styles.reqPrimaryText}>{t.acceptDm}</Text>
            </Pressable>
            <Pressable style={styles.reqButton} onPress={decline}>
              <Text style={styles.reqText}>{t.declineDm}</Text>
            </Pressable>
            <Pressable style={styles.reqButton} onPress={block}>
              <Text style={[styles.reqText, styles.danger]}>{t.block}</Text>
            </Pressable>
          </View>
          <Pressable onPress={() => openReport()} hitSlop={6}>
            <Text style={styles.reportLink}>{t.report}</Text>
          </Pressable>
        </View>
      )}

      {loading ? (
        <View style={styles.centered}>
          <ActivityIndicator color={colors.primary} />
        </View>
      ) : (
        <FlatList
          style={styles.flex}
          inverted
          data={messages}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          onEndReached={loadMore}
          onEndReachedThreshold={0.3}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item, index }) => {
            const mine = item.sender_id === uid;
            // 목록이 거꾸로라 index-1 이 바로 다음(아래) 메시지
            const next = messages[index - 1];
            const showTime =
              !next ||
              next.sender_id !== item.sender_id ||
              new Date(next.created_at).getTime() - new Date(item.created_at).getTime() > 5 * 60 * 1000;
            return (
              <View style={[styles.msgRow, mine ? styles.msgRowMine : styles.msgRowTheirs]}>
                <Pressable
                  onLongPress={() => onLongPress(item)}
                  style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}
                >
                  <Text style={[styles.msgText, mine && styles.msgTextMine]} selectable>
                    {item.body}
                  </Text>
                </Pressable>
                {showTime && <Text style={styles.time}>{formatDate(item.created_at)}</Text>}
              </View>
            );
          }}
        />
      )}

      {isOutgoingRequest && (
        <Text style={styles.outgoingHint}>{requestFull ? t.dmRequestLimit : t.outgoingRequestHint}</Text>
      )}

      <View style={[styles.inputBar, { paddingBottom: Math.max(insets.bottom, 10) }]}>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          placeholder={t.messageInputPlaceholder}
          placeholderTextColor={colors.placeholder}
          multiline
          maxLength={MAX_LENGTH}
          editable={!requestFull}
        />
        <Pressable
          style={[styles.sendButton, (!text.trim() || sending || requestFull) && styles.sendDisabled]}
          onPress={send}
          disabled={!text.trim() || sending || requestFull}
          accessibilityLabel={t.send}
        >
          <Ionicons name="arrow-up" size={20} color="#FFFFFF" />
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.background },
  muted: { color: colors.muted, fontSize: 14 },
  headerTitle: { flexDirection: 'row', alignItems: 'center', gap: 8, maxWidth: 220 },
  headerName: { fontSize: 16, fontWeight: '700', color: colors.text },
  list: { paddingHorizontal: 14, paddingVertical: 12, gap: 4 },
  msgRow: { maxWidth: '80%', marginVertical: 1 },
  msgRowMine: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  msgRowTheirs: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  bubble: { borderRadius: 18, paddingHorizontal: 14, paddingVertical: 9 },
  bubbleMine: { backgroundColor: colors.primary, borderBottomRightRadius: 6 },
  bubbleTheirs: { backgroundColor: colors.card, borderBottomLeftRadius: 6 },
  msgText: { fontSize: 15, lineHeight: 21, color: colors.text },
  msgTextMine: { color: '#FFFFFF' },
  time: { fontSize: 11, color: colors.muted, marginTop: 3, marginHorizontal: 4, marginBottom: 6 },
  requestBox: {
    margin: 12,
    padding: 14,
    borderRadius: 14,
    backgroundColor: colors.card,
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  requestTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  requestBody: { fontSize: 13, color: colors.muted, lineHeight: 19 },
  requestButtons: { flexDirection: 'row', gap: 8, marginTop: 4 },
  reqButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  reqPrimary: { backgroundColor: colors.primary, borderColor: colors.primary },
  reqPrimaryText: { color: '#FFFFFF', fontWeight: '700', fontSize: 14 },
  reqText: { color: colors.text, fontWeight: '600', fontSize: 14 },
  danger: { color: colors.danger },
  reportLink: { fontSize: 12, color: colors.muted, textAlign: 'center', textDecorationLine: 'underline' },
  outgoingHint: { fontSize: 12, color: colors.muted, textAlign: 'center', paddingHorizontal: 20, paddingBottom: 6 },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 8,
    backgroundColor: colors.card,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 120,
    borderRadius: 20,
    backgroundColor: colors.background,
    paddingHorizontal: 14,
    paddingTop: 10,
    paddingBottom: 10,
    fontSize: 15,
    color: colors.text,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: { opacity: 0.4 },
});
