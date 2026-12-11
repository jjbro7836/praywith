import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput } from 'react-native';

import { Avatar } from '../components/Avatar';
import { t } from '../lib/i18n';
import { useMyProfile } from '../lib/profile';
import { colors } from '../lib/theme';

const MAX_NAME = 30;
const MAX_BIO = 300;

/** 프로필 수정: 닉네임과 한 줄 소개 */
export default function ProfileEditScreen() {
  const { profile, saveProfile } = useMyProfile();
  const [name, setName] = useState(profile.display_name ?? '');
  const [bio, setBio] = useState(profile.bio ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    const { error: saveError } = await saveProfile({
      display_name: name.trim() || null,
      bio: bio.trim() || null,
    });
    setSaving(false);
    if (saveError) {
      setError(`${t.postError}\n(${saveError})`);
      return;
    }
    router.back();
  };

  return (
    <ScrollView style={styles.safe} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      <Avatar name={name.trim() || null} size={72} />
      <Text style={styles.label}>{t.nickname}</Text>
      <TextInput
        style={styles.input}
        value={name}
        onChangeText={setName}
        placeholder={t.nicknamePlaceholder}
        placeholderTextColor={colors.placeholder}
        maxLength={MAX_NAME}
      />
      <Text style={styles.hint}>{t.nicknameHint}</Text>
      <Text style={styles.label}>{t.bio}</Text>
      <TextInput
        style={[styles.input, styles.multi]}
        value={bio}
        onChangeText={setBio}
        placeholder={t.bioPlaceholder}
        placeholderTextColor={colors.placeholder}
        maxLength={MAX_BIO}
        multiline
      />
      {error && <Text style={styles.error}>{error}</Text>}
      <Pressable style={[styles.button, saving && styles.disabled]} onPress={save} disabled={saving}>
        <Text style={styles.buttonText}>{saving ? t.saving : t.save}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  body: { padding: 20, gap: 10 },
  label: { fontSize: 14, fontWeight: '600', color: colors.text, marginTop: 8 },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 17,
    color: colors.text,
  },
  multi: { minHeight: 90, textAlignVertical: 'top' },
  hint: { fontSize: 13, color: colors.muted, lineHeight: 19 },
  error: { fontSize: 13, color: colors.danger },
  button: { marginTop: 12, backgroundColor: colors.primary, paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  buttonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
  disabled: { opacity: 0.4 },
});
