import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';

import { PersonRow } from '../../components/PersonRow';
import { PrayerCard } from '../../components/PrayerCard';
import { useActivity } from '../../lib/activity';
import { shareInvite, useGroups } from '../../lib/groups';
import { t } from '../../lib/i18n';
import { setPrayed } from '../../lib/prayers';
import { useSession } from '../../lib/session';
import { supabase } from '../../lib/supabase';
import { colors } from '../../lib/theme';
import type { PrayerItem } from '../../lib/types';

type Member = { user_id: string; role: 'owner' | 'member'; display_name: string | null; avatar_url: string | null };

/** 그룹 화면: 초대하기, 멤버, 그룹 기도제목, 나가기. 주소: /group/<id> */
export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const session = useSession();
  const activity = useActivity();
  const { groups, loaded, refresh: refreshGroups } = useGroups();
  const group = groups.find((g) => g.id === id) ?? null;

  const [items, setItems] = useState<PrayerItem[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [showAllMembers, setShowAllMembers] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setRefreshing(true);
    const { data, error: loadError } = await supabase
      .from('prayer_feed')
      .select('*')
      .eq('group_id', id)
      .order('created_at', { ascending: false })
      .limit(100);
    setError(loadError?.message ?? null);
    if (data) setItems(data as PrayerItem[]);
    const { data: rows } = await supabase
      .from('group_members')
      .select('user_id, role, joined_at, profiles(display_name, avatar_url)')
      .eq('group_id', id)
      .order('joined_at', { ascending: true });
    if (rows) {
      type Row = {
        user_id: string;
        role: 'owner' | 'member';
        profiles: { display_name: string | null; avatar_url: string | null } | null;
      };
      setMembers(
        (rows as unknown as Row[]).map((r) => ({
          user_id: r.user_id,
          role: r.role,
          display_name: r.profiles?.display_name ?? null,
          avatar_url: r.profiles?.avatar_url ?? null,
        })),
      );
    }
    setRefreshing(false);
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      load();
      refreshGroups();
    }, [load, refreshGroups]),
  );

  const togglePray = async (item: PrayerItem) => {
    const next = !item.prayed_by_me;
    setItems((prev) =>
      prev.map((p) =>
        p.id === item.id
          ? { ...p, prayed_by_me: next, prayer_count: p.prayer_count + (next ? 1 : -1) }
          : p,
      ),
    );
    const { error: prayError } = await setPrayed(item.id, session.user.id, next);
    if (prayError) load();
    activity.refresh();
  };

  const leave = () => {
    if (!group) return;
    Alert.alert(t.leaveConfirm(group.name), t.leaveBody, [
      { text: t.cancel, style: 'cancel' },
      {
        text: t.leaveGroup,
        style: 'destructive',
        onPress: async () => {
          const { error: leaveError } = await supabase
            .from('group_members')
            .delete()
            .eq('group_id', group.id)
            .eq('user_id', session.user.id);
          if (leaveError) {
            Alert.alert(t.postError, leaveError.message);
            return;
          }
          await refreshGroups();
          activity.refresh();
          router.back();
        },
      },
    ]);
  };

  if (loaded && !group) {
    return (
      <View style={styles.centered}>
        <Text style={styles.muted}>{t.groupNotFound}</Text>
      </View>
    );
  }

  return (
    <>
      <Stack.Screen options={{ title: group?.name ?? '' }} />
      <FlatList
        style={styles.flex}
        data={items}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}
        ListHeaderComponent={
          group ? (
            <View style={styles.header}>
              <View style={styles.card}>
                <Text style={styles.name}>{group.name}</Text>
                <Text style={styles.muted}>
                  {t.members(group.member_count)}
                  {group.role === 'owner' ? ` · ${t.owner}` : ''}
                </Text>
                <View style={styles.codeBox}>
                  <Text style={styles.muted}>{t.inviteCode}</Text>
                  <Text style={styles.code} selectable>
                    {group.invite_code}
                  </Text>
                </View>
                <Pressable style={styles.kakao} onPress={() => shareInvite(group)}>
                  <Text style={styles.kakaoText}>💬 {t.invite}</Text>
                </Pressable>
                <Text style={styles.hint}>{t.inviteHint}</Text>
              </View>
              {members.length > 0 && (
                <View style={styles.card}>
                  <Text style={styles.sectionTitle}>
                    {t.groupMembersTitle} {members.length}
                  </Text>
                  <Text style={styles.hint}>{t.groupMembersHint}</Text>
                  {(showAllMembers ? members : members.slice(0, 5)).map((m) => (
                    <PersonRow
                      key={m.user_id}
                      userId={m.user_id}
                      name={m.user_id === session.user.id ? `${m.display_name || t.someone} (${t.me})` : m.display_name}
                      avatarUrl={m.avatar_url}
                      sub={m.role === 'owner' ? t.owner : null}
                    />
                  ))}
                  {!showAllMembers && members.length > 5 && (
                    <Pressable onPress={() => setShowAllMembers(true)} hitSlop={6}>
                      <Text style={styles.link}>{t.showAll(members.length)}</Text>
                    </Pressable>
                  )}
                </View>
              )}
              <Pressable
                style={styles.composer}
                onPress={() => router.push({ pathname: '/write', params: { groupId: group.id } })}
              >
                <Text style={styles.composerText}>{t.postToGroup}</Text>
              </Pressable>
              {error && <Text style={styles.error}>{`${t.loadError}\n(${error})`}</Text>}
            </View>
          ) : undefined
        }
        ListEmptyComponent={
          !refreshing && group ? <Text style={styles.empty}>{t.groupEmpty}</Text> : undefined
        }
        ListFooterComponent={
          group ? (
            <Pressable style={styles.leave} onPress={leave}>
              <Text style={styles.leaveText}>{t.leaveGroup}</Text>
            </Pressable>
          ) : undefined
        }
        renderItem={({ item }) => <PrayerCard item={item} onTogglePray={togglePray} hideGroup />}
      />
    </>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  list: { padding: 16, gap: 12 },
  header: { gap: 12, marginBottom: 4 },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 16, gap: 8 },
  name: { fontSize: 22, fontWeight: '700', color: colors.text },
  muted: { fontSize: 13, color: colors.muted, lineHeight: 19, textAlign: 'left' },
  codeBox: {
    marginTop: 4,
    backgroundColor: colors.background,
    borderRadius: 12,
    padding: 12,
    alignItems: 'center',
    gap: 2,
  },
  code: { fontSize: 28, fontWeight: '800', letterSpacing: 6, color: colors.text },
  kakao: {
    backgroundColor: '#FEE500',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  kakaoText: { color: '#191919', fontWeight: '700', fontSize: 16 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: colors.text },
  link: { fontSize: 14, fontWeight: '600', color: colors.primary, paddingTop: 4 },
  hint: { fontSize: 12, color: colors.muted, lineHeight: 18 },
  composer: { backgroundColor: colors.card, borderRadius: 16, padding: 16 },
  composerText: { fontSize: 16, color: colors.placeholder },
  error: { color: colors.danger, fontSize: 13 },
  empty: { textAlign: 'center', color: colors.muted, marginTop: 24, lineHeight: 22 },
  leave: { alignItems: 'center', paddingVertical: 20 },
  leaveText: { color: colors.danger, fontSize: 14, fontWeight: '600' },
});
