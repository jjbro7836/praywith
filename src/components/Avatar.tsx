import Ionicons from '@expo/vector-icons/Ionicons';
import { StyleSheet, View } from 'react-native';

/**
 * 프로필 동그라미. 사진이 없으면 쓰레드·인스타처럼 회색 바탕에 사람 실루엣.
 * name 은 나중에 사진이 없을 때 접근성 라벨 등에 쓰려고 받아 둠
 */
export function Avatar({ size = 32 }: { name?: string | null; size?: number }) {
  return (
    <View style={[styles.circle, { width: size, height: size, borderRadius: size / 2 }]}>
      <Ionicons name="person" size={size * 0.78} color="#FFFFFF" style={{ marginTop: size * 0.28 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: '#D6D6D6' },
});
