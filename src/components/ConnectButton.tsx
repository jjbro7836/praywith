import { useState } from 'react';
import { Alert, Pressable, StyleSheet, Text } from 'react-native';

import { t } from '../lib/i18n';
import { acceptConnection, removeConnection, requestConnection } from '../lib/people';
import { useMyProfile } from '../lib/profile';
import { colors } from '../lib/theme';
import type { ConnectionState } from '../lib/types';

/** 연결하기 / 요청 보냄 / 수락하기 / 연결됨 버튼 하나로 */
export function ConnectButton(props: {
  userId: string;
  name: string;
  state: ConnectionState | null;
  onChange: (next: ConnectionState | null) => void;
  small?: boolean;
}) {
  const { profile, refresh } = useMyProfile();
  const [busy, setBusy] = useState(false);
  const { state } = props;

  const run = async (fn: () => Promise<{ error: unknown }>, next: ConnectionState | null) => {
    setBusy(true);
    const { error } = await fn();
    setBusy(false);
    if (error) {
      Alert.alert(t.postError, (error as { message?: string }).message ?? '');
      return;
    }
    props.onChange(next);
    refresh();
  };

  const onPress = () => {
    if (busy) return;
    if (state === null) {
      if (!profile.display_name?.trim()) {
        Alert.alert(t.nameNeeded);
        return;
      }
      setBusy(true);
      requestConnection(props.userId).then(({ state: next, error }) => {
        setBusy(false);
        if (error) {
          Alert.alert(t.postError, error.message);
          return;
        }
        props.onChange(next);
        refresh();
      });
    } else if (state === 'received') {
      run(() => acceptConnection(props.userId), 'connected');
    } else if (state === 'sent') {
      Alert.alert(t.cancelRequest, undefined, [
        { text: t.cancel, style: 'cancel' },
        { text: t.cancelRequest, style: 'destructive', onPress: () => run(() => removeConnection(props.userId), null) },
      ]);
    } else {
      Alert.alert(t.disconnectConfirm(props.name), undefined, [
        { text: t.cancel, style: 'cancel' },
        { text: t.disconnect, style: 'destructive', onPress: () => run(() => removeConnection(props.userId), null) },
      ]);
    }
  };

  const filled = state === null || state === 'received';
  const label =
    state === null ? t.connect : state === 'received' ? t.acceptRequest : state === 'sent' ? t.requested : `✓ ${t.connected}`;

  return (
    <Pressable
      style={[styles.button, props.small && styles.small, filled ? styles.filled : styles.outline, busy && styles.busy]}
      onPress={onPress}
      hitSlop={6}
    >
      <Text style={[styles.text, filled ? styles.textFilled : styles.textOutline]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 999, alignItems: 'center' },
  small: { paddingHorizontal: 14, paddingVertical: 7 },
  filled: { backgroundColor: colors.primary },
  outline: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.card },
  busy: { opacity: 0.5 },
  text: { fontSize: 14, fontWeight: '700' },
  textFilled: { color: '#FFFFFF' },
  textOutline: { color: colors.text },
});
