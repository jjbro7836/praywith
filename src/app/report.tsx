import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { t } from '../lib/i18n';
import { blockUser, reportUser, useMessages } from '../lib/messages';
import { colors } from '../lib/theme';
import type { ReportReason } from '../lib/types';

const REASONS: ReportReason[] = ['spam', 'proselytizing', 'harassment', 'inappropriate', 'other'];

/** 사람(또는 그 사람의 메시지) 신고. 운영자는 Supabase의 user_reports 표에서 확인 */
export default function ReportScreen() {
  const { userId, name, messageId } = useLocalSearchParams<{ userId: string; name?: string; messageId?: string }>();
  const inbox = useMessages();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [detail, setDetail] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(true);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!userId || !reason || busy) return;
    setBusy(true);
    const { error } = await reportUser({ target: userId, reason, detail, messageId: messageId ?? null });
    if (!error && alsoBlock) await blockUser(userId);
    setBusy(false);
    if (error) {
      Alert.alert(t.postError, error.message);
      return;
    }
    inbox.refresh();
    Alert.alert(t.reportDone);
    router.back();
  };

  return (
    <ScrollView style={styles.safe} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      {name ? <Text style={styles.who}>{name}</Text> : null}
      <Text style={styles.label}>{t.reportWhy}</Text>
      <View style={styles.card}>
        {REASONS.map((r, i) => (
          <Pressable
            key={r}
            style={[styles.option, i > 0 && styles.optionBorder]}
            onPress={() => setReason(r)}
            accessibilityRole="radio"
            accessibilityState={{ checked: reason === r }}
          >
            <Text style={styles.optionText}>{t.reportReasons[r]}</Text>
            <View style={[styles.radio, reason === r && styles.radioOn]} />
          </Pressable>
        ))}
      </View>
      <TextInput
        style={styles.input}
        value={detail}
        onChangeText={setDetail}
        placeholder={t.reportDetail}
        placeholderTextColor={colors.placeholder}
        multiline
        maxLength={500}
      />
      <View style={[styles.card, styles.switchRow]}>
        <Text style={styles.optionText}>{t.reportAlsoBlock}</Text>
        <Switch value={alsoBlock} onValueChange={setAlsoBlock} />
      </View>
      <Pressable style={[styles.button, (!reason || busy) && styles.disabled]} onPress={submit} disabled={!reason || busy}>
        <Text style={styles.buttonText}>{t.reportSubmit}</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  body: { padding: 16, gap: 12 },
  who: { fontSize: 18, fontWeight: '700', color: colors.text },
  label: { fontSize: 15, fontWeight: '600', color: colors.text },
  card: { backgroundColor: colors.card, borderRadius: 14, paddingHorizontal: 14 },
  option: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14 },
  optionBorder: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  optionText: { flex: 1, fontSize: 15, color: colors.text },
  radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.border },
  radioOn: { borderColor: colors.primary, borderWidth: 6 },
  input: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
    minHeight: 90,
    fontSize: 15,
    color: colors.text,
    textAlignVertical: 'top',
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10 },
  button: { backgroundColor: colors.danger, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  disabled: { opacity: 0.4 },
  buttonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
});
