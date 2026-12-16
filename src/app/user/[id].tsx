import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { Avatar } from '../../components/Avatar';
import { ChurchRow } from '../../components/ChurchRow';
import { ConnectButton } from '../../components/ConnectButton';
import { PrayerCard } from '../../components/PrayerCard';
import { useActivity } from '../../lib/activity';
import { t } from '../../lib/i18n';
import { confirmBlock, isBlockedByMe, openDmWith, unblockUser, useMessages } from '../../lib/messages';
import { setPrayed } from '../../lib/prayers';
import { useMyProfile } from '../../lib/profile';
import { useSession } from '../../lib/session';
import { supabase } from '../../lib/supabase';
import { cardShadow, colors } from '../../lib/theme';
import type { ChurchHistory, ConnectionState, PrayerItem } from '../../lib/types';

type Person = { display_name: string | null; bio: string | null; avatar_url: string | null };

/** 다른 사람 프로필: 소개, 교회 이력(보이는 것만), 연결하기, 이름 걸고 올린 기도제목 */
export default function UserScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const session = useSession();
  const activity = useActivity();
  const { connections, profile: me, refresh: refreshMe } = useMyProfile();
  const inbox = useMessages();
  const [blocked, setBlocked] = useState(false);
  const [opening, setOpening] = useState(false);
  const isMe = id === session.user.id;

  const [person, setPerson] = useState<Person | null>(null);
  const [churches, setChurches] = useState<ChurchHistory[]>([]);
  const [prayers, setPrayers] = useState<PrayerItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [override, setOverride] = useState<{ state: ConnectionState | null } | null>(null);

  const fromList = connections.find((c) => c.user_id === id)?.state ?? null;
  const state = override ? override.state : fromList;

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    const [p, c, f, b] = await Promise.all([
      supabase.from('profiles').select('display_name, bio, avatar_url').eq('id', id).maybeSingle(),
      supabase.from('church_history').select('*').eq('user_id', id).order('start_year', { ascending: false }),
      supabase.from('prayer_feed').select('*').eq('author_id', id).order('created_at', { ascending: false }).limit(30),
      isBlockedByMe(id),
    ]);
    setBlocked(b);
    setNotFound(!p.data);
    setPerson((p.data as Person) ?? null);
    setChurches((c.data as ChurchHistory[]) ?? []);
    setPrayers((f.data as PrayerItem[]) ?? []);
    setOverride(null);
    setLoading(false);
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const togglePray = async (item: PrayerItem) => {
    const next = !item.prayed_by_me;
    setPrayers((prev) =>
      prev.map((p) => (p.id === item.id ? { ...p, prayed_by_me: next, prayer_count: p.prayer_count + (next ? 1 : -1) } : p)),
    );
    const { error } = await setPrayed(item.id, session.user.id, next);
    if (error) load();
    activity.refresh();
  };

  const name = person?.display_name || t.someone;

  const message = async () => {
    if (opening) return;
    setOpening(true);
    await openDmWith(id, me.display_name);
    setOpening(false);
  };

  const afterBlock = () => {
    setBlocked(true);
    setOverride({ state: null });
    refreshMe();
    inbox.refresh();
    Alert.alert(t.blocked);
  };

  const unblock = async () => {
    const { error } = await unblockUser(id);
    if (error) {
      Alert.alert(t.postError, error.message);
      return;
    }
    setBlocked(false);
    inbox.refresh();
  };

  const openMenu = () => {
    Alert.alert(name, undefined, [
      { text: t.report, onPress: () => router.push({ pathname: '/report', params: { userId: id, name } }) },
      blocked
        ? { text: t.unblock, onPress: unblock }
        : { text: t.block, style: 'destructive' as const, onPress: () => confirmBlock(id, name, afterBlock) },
      { text: t.cancel, style: 'cancel' as const },
    ]);
  };

  return (
    <>
      <Stack.Screen
        options={{
          title: person?.display_name ?? '',
          headerRight:
            isMe || !person
              ? undefined
              : () => (
                  <Pressable onPress={openMenu} hitSlop={10} accessibilityLabel={t.more}>
                    <Ionicons name="ellipsis-horizontal" size={22} color={colors.text} />
                  </Pressable>
                ),
        }}
      />
      <FlatList
        style={styles.safe}
        contentContainerStyle={styles.list}
        data={prayers}
        keyExtractor={(p) => p.id}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={load} />}
        ListHeaderComponent={
          notFound && !loading ? (
            <Text style={styles.empty}>{t.userNotFound}</Text>
          ) : (
            <View style={styles.headerBox}>
              <View style={styles.profileCard}>
                <Avatar uri={person?.avatar_url} size={72} />
                <Text style={styles.name}>{name}</Text>
                <Text style={styles.bio}>{person?.bio || t.noBio}</Text>
                {isMe ? (
                  <Pressable style={styles.outline} onPress={() => router.push('/profile-edit')}>
                    <Text style={styles.outlineText}>{t.editProfile}</Text>
                  </Pressable>
                ) : person && blocked ? (
                  <>
                    <Text style={styles.bio}>{t.blockedPerson}</Text>
                    <Pressable style={styles.outline} onPress={unblock}>
                      <Text style={styles.outlineText}>{t.unblock}</Text>
                    </Pressable>
                  </>
                ) : (
                  person && (
                    <View style={styles.actions}>
                      <ConnectButton
                        userId={id}
                        name={name}
                        state={state}
                        onChange={(next) => setOverride({ state: next })}
                      />
                      <Pressable style={[styles.outline, opening && styles.busy]} onPress={message}>
                        <Text style={styles.outlineText}>{t.sendMessage}</Text>
                      </Pressable>
                    </View>
                  )
                )}
              </View>
              {churches.length > 0 && (
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>{t.myChurches}</Text>
                  {churches.map((c) => (
                    <ChurchRow key={c.id} item={c} />
                  ))}
                </View>
              )}
              <Text style={styles.sectionTitle}>{t.theirPrayers}</Text>
            </View>
          )
        }
        ListEmptyComponent={loading || notFound ? undefined : <Text style={styles.emptySmall}>{t.theirPrayersEmpty}</Text>}
        renderItem={({ item }) => <PrayerCard item={item} onTogglePray={togglePray} />}
      />
    </>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  list: { padding: 16, gap: 12 },
  headerBox: { gap: 12 },
  profileCard: {
    backgroundColor: colors.card,
    borderRadius: 18,
    padding: 20,
    alignItems: 'center',
    gap: 8,
    ...cardShadow,
  },
  name: { fontSize: 22, fontWeight: '800', color: colors.text },
  bio: { fontSize: 14, color: colors.muted, textAlign: 'center', lineHeight: 20, marginBottom: 6 },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 16, gap: 2 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: colors.text, marginBottom: 4 },
  outline: { borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 18, paddingVertical: 9 },
  actions: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  busy: { opacity: 0.5 },
  outlineText: { fontSize: 14, fontWeight: '700', color: colors.text },
  empty: { fontSize: 15, color: colors.muted, textAlign: 'center', marginTop: 40 },
  emptySmall: { fontSize: 14, color: colors.muted, textAlign: 'center', marginTop: 10 },
});
