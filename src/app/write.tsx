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

import { useActivity } from '../lib/activity';
import { deviceLanguageTag, t } from '../lib/i18n';
import { supabase } from '../lib/supabase';
import { colors } from '../lib/theme';

const MAX_LENGTH = 2000;

/** 기도제목 올리기. ?id= 가 있으면 그 기도제목 수정 */
export default function WriteScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const activity = useActivity();
  const [draft, setDraft] = useState('');
  const [hideName, setHideName] = useState(false);
  const [loadingExisting, setLoadingExisting] = useState(Boolean(id));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    supabase
      .from('prayer_requests')
      .select('content, is_anonymous')
      .eq('id', id)
      .single()
      .then(({ data, error: loadError }) => {
        if (data) {
          setDraft(data.content);
          setHideName(data.is_anonymous);
        }
        if (loadError) setError(loadError.message);
        setLoadingExisting(false);
      });
  }, [id]);

  const canSave = Boolean(draft.trim()) && !saving && !loadingExisting;

  const save = async () => {
    const content = draft.trim();
    if (!canSave) return;
    setSaving(true);
    setError(null);
    const { error: saveError } = id
      ? await supabase.from('prayer_requests').update({ content, is_anonymous: hideName }).eq('id', id)
      : await supabase
          .from('prayer_requests')
          .insert({ content, language: deviceLanguageTag, is_anonymous: hideName });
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
          <Text style={styles.visibility}>{t.visibilityPublic}</Text>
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
