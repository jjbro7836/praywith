import { Pressable, StyleSheet, Text } from 'react-native';

import { t } from '../lib/i18n';
import { colors } from '../lib/theme';

export function PrayButton({ prayed, onPress }: { prayed: boolean; onPress: () => void }) {
  return (
    <Pressable
      style={[styles.button, prayed && styles.on]}
      onPress={onPress}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityState={{ selected: prayed }}
    >
      <Text style={[styles.text, prayed && styles.textOn]}>🙏 {prayed ? t.prayed : t.pray}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    borderWidth: 1.5,
    borderColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  on: { backgroundColor: colors.primary },
  text: { color: colors.primary, fontWeight: '700', fontSize: 14 },
  textOn: { color: '#FFFFFF' },
});
