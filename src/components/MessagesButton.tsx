import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../lib/i18n';
import { useMessages } from '../lib/messages';
import { colors } from '../lib/theme';

/** 화면 위쪽 오른편 메시지 아이콘 (안 읽은 메시지·받은 요청 수 표시) */
export function MessagesButton() {
  const { unreadCount, requests } = useMessages();
  const count = unreadCount + requests.length;
  return (
    <Pressable
      onPress={() => router.push('/messages')}
      hitSlop={10}
      style={styles.button}
      accessibilityLabel={count > 0 ? `${t.dmTitle}, ${t.newMessages(count)}` : t.dmTitle}
    >
      <Ionicons name="paper-plane-outline" size={25} color={colors.text} />
      {count > 0 && (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{count > 99 ? '99+' : count}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { padding: 4 },
  badge: {
    position: 'absolute',
    top: -2,
    right: -6,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 5,
    backgroundColor: colors.danger,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
});
