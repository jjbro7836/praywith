import { Pressable, ScrollView, StyleSheet, Text } from 'react-native';

import { colors } from '../lib/theme';

export type Chip = { key: string; label: string };

/** 가로로 넘기는 선택 버튼 줄 (피드 필터, 공개 범위 고르기) */
export function Chips(props: { chips: Chip[]; selected: string; onSelect: (key: string) => void }) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.row}
      keyboardShouldPersistTaps="handled"
    >
      {props.chips.map((chip) => {
        const on = chip.key === props.selected;
        return (
          <Pressable
            key={chip.key}
            style={[styles.chip, on && styles.chipOn]}
            onPress={() => props.onSelect(chip.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
          >
            <Text style={[styles.text, on && styles.textOn]} numberOfLines={1}>
              {chip.label}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  row: { gap: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: colors.card,
    maxWidth: 220,
  },
  chipOn: { backgroundColor: colors.text },
  text: { fontSize: 14, fontWeight: '600', color: colors.muted },
  textOn: { color: '#FFFFFF' },
});
