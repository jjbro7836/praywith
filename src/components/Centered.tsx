import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { colors } from '../lib/theme';

export function Centered(props: {
  text: string;
  spinner?: boolean;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <SafeAreaView style={styles.safe}>
      {props.spinner && <ActivityIndicator />}
      <Text style={styles.text}>{props.text}</Text>
      {props.actionLabel && (
        <Pressable style={styles.button} onPress={props.onAction}>
          <Text style={styles.buttonText}>{props.actionLabel}</Text>
        </Pressable>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
  },
  text: { fontSize: 14, color: colors.muted, textAlign: 'center', lineHeight: 21 },
  button: {
    backgroundColor: colors.primary,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
  },
  buttonText: { color: '#FFFFFF', fontWeight: '600', fontSize: 15 },
});
