import { StyleSheet, Text, View } from 'react-native';

import { colors } from '../lib/theme';

const PALETTE = ['#5C7CFA', '#20C997', '#FAB005', '#FF8787', '#9775FA', '#4DABF7', '#F783AC'];

/** 이름 첫 글자 동그라미. 이름이 없으면(익명·누군가) 회색 */
export function Avatar({ name, size = 32 }: { name: string | null; size?: number }) {
  const initial = name?.trim().charAt(0).toUpperCase() ?? '';
  const bg = initial ? PALETTE[hash(name ?? '') % PALETTE.length] : colors.border;
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2, backgroundColor: bg }]}>
      <Text style={[styles.text, { fontSize: size * 0.45 }]}>{initial || '·'}</Text>
    </View>
  );
}

function hash(s: string) {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
  text: { color: '#FFFFFF', fontWeight: '700' },
});
