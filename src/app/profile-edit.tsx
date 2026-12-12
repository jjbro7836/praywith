import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { Avatar } from '../components/Avatar';
import { pickAvatar, removeAvatar, uploadAvatar } from '../lib/avatar';
import { t } from '../lib/i18n';
import { useMyProfile } from '../lib/profile';
import { useSession } from '../lib/session';
import { colors } from '../lib/theme';

const MAX_NAME = 30;
const MAX_BIO = 300;

/** 프로필 수정: 사진, 닉네임, 한 줄 소개 */
export default function ProfileEditScreen() {
  const session = useSession();
  const { profile, saveProfile } = useMyProfile();
  const [name, setName] = useState(profile.display_name ?? '');
  const [bio, setBio] = useState(profile.bio ?? '');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 사진은 고르는 즉시 올리고 저장 (닉네임·소개 저장과 따로)
  const choosePhoto = async () => {
    if (uploading) return;
    setError(null);
    const picked = await pickAvatar();
    if (picked.denied) {
      Alert.alert(t.photoDenied);
      return;
    }
    if (!picked.uri) return;
    setUploading(true);
    const { url, error: uploadError } = await uploadAvatar(session.user.id, picked.uri);
    if (uploadError || !url) {
      setUploading(false);
      setError(`${t.postError}\n(${uploadError?.message ?? ''})`);
      return;
    }
    const { error: saveError } = await saveProfile({ avatar_url: url });
    setUploading(false);
    if (saveError) setError(`${t.postError}\n(${saveError})`);
  };

  const deletePhoto = async () => {
    setUploading(true);
    await removeAvatar(session.user.id);
    const { error: saveError } = await saveProfile({ avatar_url: null });
    setUploading(false);
    if (saveError) setError(`${t.postError}\n(${saveError})`);
  };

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
      <View style={styles.photoBox}>
        <Pressable onPress={choosePhoto} disabled={uploading}>
          <Avatar uri={profile.avatar_url} size={96} />
          {uploading && (
            <View style={styles.photoOverlay}>
              <ActivityIndicator color="#FFFFFF" />
            </View>
          )}
        </Pressable>
        <View style={styles.photoButtons}>
          <Pressable onPress={choosePhoto} disabled={uploading} hitSlop={8}>
            <Text style={styles.link}>
              {uploading ? t.uploadingPhoto : profile.avatar_url ? t.changePhoto : t.addPhoto}
            </Text>
          </Pressable>
          {profile.avatar_url && !uploading ? (
            <Pressable onPress={deletePhoto} hitSlop={8}>
              <Text style={styles.mutedLink}>{t.removePhoto}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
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
  photoBox: { alignItems: 'center', gap: 10, marginBottom: 6 },
  photoOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 48,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoButtons: { flexDirection: 'row', gap: 18 },
  link: { color: colors.primary, fontWeight: '600', fontSize: 15 },
  mutedLink: { color: colors.muted, fontWeight: '600', fontSize: 15 },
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
