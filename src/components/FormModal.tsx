import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { colors } from '../lib/theme';

/** 입력칸 하나와 버튼 하나짜리 간단한 화면 (그룹 만들기, 코드로 참여) */
export function SingleInputForm(props: {
  label: string;
  hint?: string;
  value: string;
  onChangeText: (v: string) => void;
  buttonLabel: string;
  onSubmit: () => void;
  disabled: boolean;
  error?: string | null;
  inputProps?: TextInputProps;
}) {
  return (
    <View style={styles.body}>
      <Text style={styles.label}>{props.label}</Text>
      <TextInput
        style={styles.input}
        value={props.value}
        onChangeText={props.onChangeText}
        placeholderTextColor={colors.placeholder}
        autoFocus
        returnKeyType="done"
        onSubmitEditing={props.onSubmit}
        {...props.inputProps}
      />
      {props.hint ? <Text style={styles.hint}>{props.hint}</Text> : null}
      {props.error ? <Text style={styles.error}>{props.error}</Text> : null}
      <Pressable
        style={[styles.button, props.disabled && styles.disabled]}
        onPress={props.onSubmit}
        disabled={props.disabled}
      >
        <Text style={styles.buttonText}>{props.buttonLabel}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, padding: 20, gap: 10, backgroundColor: colors.background },
  label: { fontSize: 14, fontWeight: '600', color: colors.text },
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
  hint: { fontSize: 13, color: colors.muted, lineHeight: 19 },
  error: { fontSize: 13, color: colors.danger },
  button: {
    marginTop: 8,
    backgroundColor: colors.primary,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  buttonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
  disabled: { opacity: 0.4 },
});
