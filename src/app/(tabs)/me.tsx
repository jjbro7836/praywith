import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useGroups } from '../../lib/groups';
import { t } from '../../lib/i18n';
import { useSession } from '../../lib/session';
import { supabase } from '../../lib/supabase';
import { colors } from '../../lib/theme';

const MAX_NAME = 30;

/** 나: 지금은 닉네임만. 사진·교회 등 프로필은 1차(1월)에 추가 */
export default function MeScreen() {
  const session = useSession();
  const { groups, refresh: refreshGroups } = useGroups();

  useFocusEffect(
    useCallback(() => {
      refreshGroups();
    }, [refreshGroups]),
  );
  const [name, setName] = useState('');
  const [savedName, setSavedName] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from('profiles')
      .select('display_name')
      .eq('id', session.user.id)
      .single()
      .then(({ data }) => {
        const current = data?.display_name ?? '';
        setName(current);
        setSavedName(current);
      });
  }, [session.user.id]);

  const changed = name.trim() !== savedName;

  const save = async () => {
    if (!changed || saving) return;
    const next = name.trim();
    setSaving(true);
    setError(null);
    setMessage(null);
    const { error: saveError } = await supabase
      .from('profiles')
      .update({ display_name: next || null, updated_at: new Date().toISOString() })
      .eq('id', session.user.id);
    setSaving(false);
    if (saveError) {
      setError(saveError.message);
      return;
    }
    setName(next);
    setSavedName(next);
    setMessage(t.saved);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{t.meTitle}</Text>
        <View style={styles.card}>
          <Text style={styles.label}>{t.nickname}</Text>
          <View style={styles.row}>
            <TextInput
              style={styles.input}
              value={name}
              onChangeText={(v) => {
                setName(v);
                setMessage(null);
              }}
              placeholder={t.nicknamePlaceholder}
              placeholderTextColor={colors.placeholder}
              maxLength={MAX_NAME}
              returnKeyType="done"
              onSubmitEditing={save}
            />
            <Pressable
              style={[styles.button, (!changed || saving) && styles.disabled]}
              onPress={save}
              disabled={!changed || saving}
            >
              <Text style={styles.buttonText}>{saving ? t.saving : t.save}</Text>
            </Pressable>
          </View>
          <Text style={styles.hint}>{t.nicknameHint}</Text>
          {message && <Text style={styles.ok}>{message}</Text>}
          {error && <Text style={styles.error}>{`${t.postError}\n(${error})`}</Text>}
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
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  body: { padding: 16, gap: 16 },
  title: { fontSize: 28, fontWeight: '700', color: colors.text },
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 16, gap: 10 },
  label: { fontSize: 14, fontWeight: '600', color: colors.text },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: colors.text,
  },
  button: { backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 999 },
  buttonText: { color: '#FFFFFF', fontWeight: '600', fontSize: 15 },
  disabled: { opacity: 0.4 },
  hint: { fontSize: 13, color: colors.muted, lineHeight: 19 },
  ok: { fontSize: 13, color: colors.answered },
  error: { color: colors.danger, fontSize: 13 },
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
