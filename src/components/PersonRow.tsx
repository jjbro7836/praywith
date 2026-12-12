import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../lib/i18n';
import { colors } from '../lib/theme';
import { Avatar } from './Avatar';

/** 사람 한 줄: 동그라미, 이름, 설명. 누르면 그 사람 프로필로 */
export function PersonRow(props: {
  userId: string;
  name: string | null;
  avatarUrl?: string | null; sub?: string | null; right?: ReactNode }) {
  return (
    <Pressable
      style={styles.row}
      onPress={() => router.push({ pathname: '/user/[id]', params: { id: props.userId } })}
    >
      <Avatar uri={props.avatarUrl} size={44} />
      <View style={styles.texts}>
        <Text style={styles.name} numberOfLines={1}>
          {props.name || t.someone}
        </Text>
        {props.sub ? (
          <Text style={styles.sub} numberOfLines={2}>
            {props.sub}
          </Text>
        ) : null}
      </View>
      {props.right}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  texts: { flex: 1, gap: 2 },
  name: { fontSize: 16, fontWeight: '700', color: colors.text },
  sub: { fontSize: 13, color: colors.muted, lineHeight: 18 },
});
