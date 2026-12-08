import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { Chips } from '../components/Chips';
import { useActivity } from '../lib/activity';
import { useGroups } from '../lib/groups';
import { deviceLanguageTag, t } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import { colors } from '../lib/theme';

const MAX_LENGTH = 2000;

/** 기도제목 올리기. ?id= 가 있으면 그 기도제목 수정 */
export default function WriteScreen() {
  const { id, groupId } = useLocalSearchParams<{ id?: string; groupId?: string }>();
  const activity = useActivity();
  const { groups } = useGroups();
  /** 'public' 또는 그룹 id. null 이면 아직 고르지 않음 → 기본값 사용 */
  const [audience, setAudience] = useState<string | null>(groupId ?? null);
  const [draft, setDraft] = useState('');
  const [hideName, setHideName] = useState(false);
  const [loadingExisting, setLoadingExisting] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    supabase
      .from('prayer_requests')
      .select('content, is_anonymous, group_id')
      .eq('id', id)
      .single()
      .then(({ data, error: loadError }) => {
        if (data) {
          setDraft(data.content);
          setHideName(data.is_anonymous);
          setAudience(data.group_id ?? 'public');
        }
        if (loadError) setError(loadError.message);
        setLoadingExisting(false);
      });
  }, [id]);

  // 기본 공개 범위: 그룹이 있으면 첫 그룹 (실수로 개인사가 전체에 공개되는 일을 막음), 없으면 전체
  const selected = audience ?? groups[0]?.id ?? 'public';
  const selectedGroup = groups.find((g) => g.id === selected) ?? null;
  // 고른 값이 그룹이면 (목록에 없는 그룹이어도) 절대 전체 공개로 바꾸지 않음
  const target =
    selected === 'public'
      ? { visibility: 'public' as const, group_id: null }
      : { visibility: 'group' as const, group_id: selected };

  const canSave = Boolean(draft.trim()) && !saving && !loadingExisting;

  const save = async () => {
    const content = draft.trim();
    if (!canSave) return;
    setSaving(true);
    setError(null);
    const { error: saveError } = id
      ? await supabase
          .from('prayer_requests')
          .update({ content, is_anonymous: hideName, ...target })
          .eq('id', id)
      : await supabase
          .from('prayer_requests')
          .insert({ content, language: deviceLanguageTag, is_anonymous: hideName, ...target });
    setSaving(false);
    if (saveError) {
      setError(saveError.message);
      return;
    }
    activity.refresh();
    router.back();
  };

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 100 : 0}
    >
      <Stack.Screen
        options={{
          title: id ? t.editTitle : t.write,
          headerLeft: () => (
            <Pressable onPress={() => router.back()} hitSlop={8}>
              <Text style={styles.headerCancel}>{t.cancel}</Text>
            </Pressable>
          ),
          headerRight: () => (
            <Pressable onPress={save} disabled={!canSave} hitSlop={8}>
              <Text style={[styles.headerSave, !canSave && styles.disabled]}>
                {saving ? (id ? t.saving : t.posting) : id ? t.save : t.post}
              </Text>
            </Pressable>
          ),
        }}
      />
      {loadingExisting ? (
        <ActivityIndicator style={styles.loading} />
      ) : (
        <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          {groups.length > 0 && (
            <View style={styles.audience}>
              <Text style={styles.label}>{t.visibilityLabel}</Text>
              <Chips
                chips={[
                  ...groups.map((g) => ({ key: g.id, label: t.groupChip(g.name) })),
                  { key: 'public', label: t.visibilityPublicShort },
                ]}
                selected={selected}
                onSelect={setAudience}
              />
            </View>
          )}
          <Text style={[styles.visibility, selected === 'public' && styles.visibilityPublic]}>
            {selected === 'public' ? t.visibilityPublic : t.visibilityGroup(selectedGroup?.name ?? '')}
          </Text>
          <TextInput
            style={styles.input}
            placeholder={t.placeholder}
            placeholderTextColor={colors.placeholder}
            value={draft}
            onChangeText={setDraft}
            multiline
            autoFocus
            maxLength={MAX_LENGTH}
          />
          <View style={styles.row}>
            <View style={styles.switchRow}>
              <Switch value={hideName} onValueChange={setHideName} />
              <Text style={styles.muted}>{t.anonymous}</Text>
            </View>
            <Text style={styles.muted}>
              {draft.length}/{MAX_LENGTH}
            </Text>
          </View>
          {error && <Text style={styles.error}>{`${t.postError}\n(${error})`}</Text>}
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  loading: { marginTop: 40 },
  body: { padding: 16, gap: 12 },
  audience: { gap: 8 },
  label: { fontSize: 14, fontWeight: '600', color: colors.text },
  visibilityPublic: { backgroundColor: colors.newBg, color: colors.newText },
  visibility: {
    backgroundColor: '#EDF2FF',
    color: colors.primary,
    fontWeight: '600',
    fontSize: 14,
    padding: 12,
    borderRadius: 12,
    overflow: 'hidden',
  },
  input: {
    minHeight: 180,
    backgroundColor: colors.card,
    borderRadius: 16,
    padding: 16,
    fontSize: 17,
    lineHeight: 25,
    color: colors.text,
    textAlignVertical: 'top',
  },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  muted: { fontSize: 13, color: colors.muted },
  error: { color: colors.danger, fontSize: 13 },
  headerCancel: { color: colors.muted, fontSize: 16 },
  headerSave: { color: colors.primary, fontSize: 16, fontWeight: '700' },
  disabled: { opacity: 0.4 },
});
