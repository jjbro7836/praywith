import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Avatar } from '../../components/Avatar';
import { ChurchRow } from '../../components/ChurchRow';
import { ConnectButton } from '../../components/ConnectButton';
import { PersonRow } from '../../components/PersonRow';
import { useGroups } from '../../lib/groups';
import { t } from '../../lib/i18n';
import { PRIVACY_POLICY_URL } from '../../lib/links';
import { removeAvatar } from '../../lib/avatar';
import { useMessages } from '../../lib/messages';
import { loadSuggestions } from '../../lib/people';
import { unregisterPush } from '../../lib/push';
import { useMyProfile } from '../../lib/profile';
import { useSession, useSessionState } from '../../lib/session';
import { supabase } from '../../lib/supabase';
import { cardShadow, colors } from '../../lib/theme';
import type { ConnectionState, Suggestion } from '../../lib/types';

/** 나: 프로필, 교회·선교회 이력, 함께했던 사람, 연결, 그룹 */
export default function MeScreen() {
  const session = useSession();
  const { retry } = useSessionState();
  const { groups, refresh: refreshGroups } = useGroups();
  const { profile, churches, connections, receivedCount, refresh: refreshProfile } = useMyProfile();
  const { unreadCount, requests: dmRequests } = useMessages();
  const dmCount = unreadCount + dmRequests.length;
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [states, setStates] = useState<Record<string, ConnectionState | null>>({});

  useFocusEffect(
    useCallback(() => {
      refreshGroups();
      refreshProfile();
      loadSuggestions().then(({ suggestions: found }) => {
        setSuggestions(found);
        setStates({});
      });
    }, [refreshGroups, refreshProfile]),
  );

  const connectedCount = connections.filter((c) => c.state === 'connected').length;

  const deleteAccount = () => {
    Alert.alert(t.deleteAccountTitle, t.deleteAccountBody, [
      { text: t.cancel, style: 'cancel' },
      {
        text: t.deleteAccountConfirm,
        style: 'destructive',
        onPress: async () => {
          // 사진 파일은 저장 공간에서 따로 지워야 함 (없으면 그냥 넘어감)
          await removeAvatar(session.user.id);
          await unregisterPush();
          const { error: deleteError } = await supabase.rpc('delete_my_account');
          if (deleteError) {
            Alert.alert(t.postError, deleteError.message);
            return;
          }
          await AsyncStorage.removeItem('praywith.seen.v1');
          await supabase.auth.signOut({ scope: 'local' });
          // 새 익명 계정으로 처음부터 시작
          retry();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{t.meTitle}</Text>

        {/* 프로필 */}
        <Pressable style={[styles.card, styles.profileCard]} onPress={() => router.push('/profile-edit')}>
          <Avatar uri={profile.avatar_url} size={56} />
          <View style={styles.profileTexts}>
            <Text style={styles.profileName} numberOfLines={1}>
              {profile.display_name || t.nicknamePlaceholder}
            </Text>
            <Text style={styles.hint} numberOfLines={2}>
              {profile.bio || t.noBio}
            </Text>
          </View>
          <Text style={styles.link}>{t.editProfile}</Text>
        </Pressable>

        {/* 메시지 */}
        <Pressable style={[styles.card, styles.rowCard]} onPress={() => router.push('/messages')}>
          <Ionicons name="paper-plane" size={20} color={colors.primary} />
          <Text style={styles.rowText}>
            {t.dmTitle}
            {dmCount > 0 ? ` · ${t.newMessages(dmCount)}` : ''}
          </Text>
          {dmCount > 0 && <View style={styles.dot} />}
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </Pressable>

        {/* 연결 */}
        <Pressable style={[styles.card, styles.rowCard]} onPress={() => router.push('/connections')}>
          <Ionicons name="people" size={20} color={colors.primary} />
          <Text style={styles.rowText}>{t.connectionSummary(connectedCount, receivedCount)}</Text>
          {receivedCount > 0 && <View style={styles.dot} />}
          <Ionicons name="chevron-forward" size={18} color={colors.muted} />
        </Pressable>

        {/* 교회·선교회 */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.label}>{t.myChurches}</Text>
            <Pressable onPress={() => router.push('/church-add')} hitSlop={8}>
              <Text style={styles.link}>＋ {t.addChurch}</Text>
            </Pressable>
          </View>
          {churches.length === 0 && <Text style={styles.hint}>{t.churchesHint}</Text>}
          {churches.map((c) => (
            <ChurchRow
              key={c.id}
              item={c}
              showVisibility
              onPress={() => router.push({ pathname: '/church-add', params: { id: c.id } })}
            />
          ))}
        </View>

        {/* 함께했던 사람 */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Text style={styles.label}>{t.peopleTitle}</Text>
            {suggestions.length > 3 && (
              <Pressable onPress={() => router.push('/people')} hitSlop={8}>
                <Text style={styles.link}>
                  {t.seeAll} {suggestions.length}
                </Text>
              </Pressable>
            )}
          </View>
          {suggestions.length === 0 && (
            <Text style={styles.hint}>{churches.length === 0 ? t.peopleNoChurch : t.peopleEmpty}</Text>
          )}
          {suggestions.slice(0, 3).map((s) => (
            <PersonRow
              key={s.user_id}
              userId={s.user_id}
              name={s.display_name}
              avatarUrl={s.avatar_url}
              sub={t.overlapReason(s.church_name, s.department, s.overlap_start, s.overlap_end)}
              right={
                <ConnectButton
                  small
                  userId={s.user_id}
                  name={s.display_name}
                  state={states[s.user_id] ?? null}
                  onChange={(next) => setStates((prev) => ({ ...prev, [s.user_id]: next }))}
                />
              }
            />
          ))}
        </View>

        <View style={styles.card}>
          <Text style={styles.label}>{t.myGroups}</Text>
          {groups.length === 0 && <Text style={styles.hint}>{t.noGroups}</Text>}
          {groups.map((g) => (
            <Pressable
              key={g.id}
              style={styles.groupRow}
              onPress={() => router.push({ pathname: '/group/[id]', params: { id: g.id } })}
            >
              <Text style={styles.groupName} numberOfLines={1}>
                👥 {g.name}
              </Text>
              <Text style={styles.hint}>{t.members(g.member_count)} ›</Text>
            </Pressable>
          ))}
          <View style={styles.groupButtons}>
            <Pressable style={styles.outline} onPress={() => router.push('/group-new')}>
              <Text style={styles.outlineText}>＋ {t.createGroup}</Text>
            </Pressable>
            <Pressable style={styles.outline} onPress={() => router.push('/join')}>
              <Text style={styles.outlineText}>{t.joinGroup}</Text>
            </Pressable>
          </View>
        </View>
        <Text style={styles.hint}>{t.anonymousAccount}</Text>
        <View style={styles.footerLinks}>
          {PRIVACY_POLICY_URL ? (
            <Pressable onPress={() => Linking.openURL(PRIVACY_POLICY_URL)} hitSlop={8}>
              <Text style={styles.footerLink}>{t.privacyPolicy}</Text>
            </Pressable>
          ) : null}
          <Pressable onPress={() => router.push('/blocked')} hitSlop={8}>
            <Text style={styles.footerLink}>{t.blockedTitle}</Text>
          </Pressable>
          <Pressable onPress={deleteAccount} hitSlop={8}>
            <Text style={[styles.footerLink, styles.dangerLink]}>{t.deleteAccount}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  body: { padding: 16, gap: 16 },
  title: { fontSize: 30, fontWeight: '800', color: colors.text, letterSpacing: -0.5 },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 16, gap: 10, ...cardShadow },
  profileCard: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  profileTexts: { flex: 1, gap: 3 },
  profileName: { fontSize: 19, fontWeight: '800', color: colors.text },
  link: { fontSize: 14, fontWeight: '600', color: colors.primary },
  rowCard: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14 },
  rowText: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.text },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.danger },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  label: { fontSize: 14, fontWeight: '600', color: colors.text },
  hint: { fontSize: 13, color: colors.muted, lineHeight: 19 },
  footerLinks: { gap: 16, marginTop: 8, alignItems: 'flex-start' },
  footerLink: { fontSize: 14, color: colors.muted, textDecorationLine: 'underline' },
  dangerLink: { color: colors.danger },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  groupName: { flexShrink: 1, fontSize: 16, color: colors.text, fontWeight: '600' },
  groupButtons: { flexDirection: 'row', gap: 8, marginTop: 4 },
  outline: {
    flex: 1,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 11,
  },
  outlineText: { color: colors.primary, fontWeight: '600', fontSize: 14 },
});
