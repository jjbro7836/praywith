import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Tabs } from 'expo-router/tabs';
import { StyleSheet, View } from 'react-native';

import { useActivity } from '../../lib/activity';
import { useMessages } from '../../lib/messages';
import { useMyProfile } from '../../lib/profile';
import { t } from '../../lib/i18n';
import { colors } from '../../lib/theme';

type IconName = keyof typeof Ionicons.glyphMap;

function tabIcon(on: IconName, off: IconName) {
  return ({ focused }: { focused: boolean }) => (
    <Ionicons name={focused ? on : off} size={24} color={focused ? colors.primary : colors.muted} />
  );
}

export default function TabsLayout() {
  const { newCount } = useActivity();
  const { receivedCount } = useMyProfile();
  const { unreadCount, requests } = useMessages();
  const meBadge = receivedCount + unreadCount + requests.length;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        sceneStyle: { backgroundColor: colors.background },
        tabBarStyle: { borderTopColor: colors.border, backgroundColor: colors.card },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t.tabBible,
          tabBarIcon: tabIcon('book', 'book-outline'),
        }}
      />
      <Tabs.Screen
        name="prayers"
        options={{
          title: t.tabFeed,
          tabBarIcon: tabIcon('heart', 'heart-outline'),
        }}
      />
      <Tabs.Screen
        name="new"
        options={{
          title: t.post,
          tabBarLabel: () => null,
          tabBarIcon: () => (
            <View style={styles.plus}>
              <Ionicons name="add" size={26} color="#FFFFFF" />
            </View>
          ),
          tabBarAccessibilityLabel: t.write,
        }}
        listeners={{
          // + 탭은 화면을 바꾸지 않고 '올리기' 창을 띄움
          tabPress: (e) => {
            e.preventDefault();
            router.push('/write');
          },
        }}
      />
      <Tabs.Screen
        name="mine"
        options={{
          title: t.tabMine,
          tabBarIcon: tabIcon('bookmark', 'bookmark-outline'),
          tabBarBadge: newCount > 0 ? newCount : undefined,
        }}
      />
      <Tabs.Screen
        name="me"
        options={{
          title: t.tabMe,
          tabBarIcon: tabIcon('person-circle', 'person-circle-outline'),
          tabBarBadge: meBadge > 0 ? (meBadge > 99 ? '99+' : meBadge) : undefined,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  plus: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
