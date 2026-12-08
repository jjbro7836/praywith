import { router } from 'expo-router';
import { Tabs } from 'expo-router/tabs';
import { StyleSheet, Text, View } from 'react-native';

import { useActivity } from '../../lib/activity';
import { t } from '../../lib/i18n';
import { colors } from '../../lib/theme';

function Emoji({ children, focused }: { children: string; focused: boolean }) {
  return <Text style={[styles.icon, !focused && styles.iconOff]}>{children}</Text>;
}

export default function TabsLayout() {
  const { newCount } = useActivity();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.muted,
        sceneStyle: { backgroundColor: colors.background },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t.tabFeed,
          tabBarIcon: ({ focused }) => <Emoji focused={focused}>🙏</Emoji>,
        }}
      />
      <Tabs.Screen
        name="new"
        options={{
          title: t.post,
          tabBarLabel: () => null,
          tabBarIcon: () => (
            <View style={styles.plus}>
              <Text style={styles.plusText}>＋</Text>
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
          tabBarIcon: ({ focused }) => <Emoji focused={focused}>📖</Emoji>,
          tabBarBadge: newCount > 0 ? newCount : undefined,
        }}
      />
      <Tabs.Screen
        name="me"
        options={{
          title: t.tabMe,
          tabBarIcon: ({ focused }) => <Emoji focused={focused}>🙂</Emoji>,
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  icon: { fontSize: 20 },
  iconOff: { opacity: 0.45 },
  plus: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  plusText: { color: '#FFFFFF', fontSize: 22, fontWeight: '700', lineHeight: 26 },
});
