import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, StyleSheet, View } from 'react-native';

/**
 * 프로필 동그라미. 사진이 있으면 사진, 없으면 쓰레드·인스타처럼 회색 바탕에 사람 실루엣.
 */
export function Avatar({ uri, size = 32 }: { name?: string | null; uri?: string | null; size?: number }) {
  const shape = { width: size, height: size, borderRadius: size / 2 };
  if (uri) return <Image source={{ uri }} style={[styles.photo, shape]} />;
  return (
    <View style={[styles.circle, shape]}>
      <Ionicons name="person" size={size * 0.78} color="#FFFFFF" style={{ marginTop: size * 0.28 }} />
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', backgroundColor: '#D6D6D6' },
  photo: { backgroundColor: '#D6D6D6' },
});
