import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Centered } from '../components/Centered';
import { ActivityProvider } from '../lib/activity';
import { GroupsProvider } from '../lib/groups';
import { MessagesProvider } from '../lib/messages';
import { useNotificationRouting } from '../lib/push';
import { ProfileProvider } from '../lib/profile';
import { t } from '../lib/i18n';
import { SessionProvider, useSessionState } from '../lib/session';
import { isSupabaseConfigured } from '../lib/supabase';
import { colors } from '../lib/theme';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <SessionProvider>
        <SessionGate />
      </SessionProvider>
    </SafeAreaProvider>
  );
}

/** 익명 로그인이 끝나야 앱 화면을 보여줌 */
function SessionGate() {
  const { session, error, loading, retry } = useSessionState();

  if (!isSupabaseConfigured) return <Centered text={t.notConfigured} />;
  if (loading) return <Centered text={t.signingIn} spinner />;
  if (error || !session) return <Centered text={error ?? ''} actionLabel={t.retry} onAction={retry} />;

  return (
    <ActivityProvider key={session.user.id}>
      <GroupsProvider>
        <ProfileProvider>
        <MessagesProvider>
        <NotificationRouting />
        <Stack
          screenOptions={{
            headerTintColor: colors.primary,
            headerTitleStyle: { color: colors.text },
            contentStyle: { backgroundColor: colors.background },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen name="prayer/[id]" options={{ title: t.detail, headerBackTitle: t.back }} />
          <Stack.Screen name="write" options={{ presentation: 'modal', title: t.write }} />
          <Stack.Screen name="group/[id]" options={{ title: '', headerBackTitle: t.back }} />
          <Stack.Screen name="group-new" options={{ presentation: 'modal', title: t.createGroup }} />
          <Stack.Screen name="join" options={{ presentation: 'modal', title: t.joinGroup }} />
          <Stack.Screen name="bible-picker" options={{ presentation: 'modal', title: t.pickBook }} />
          <Stack.Screen name="profile-edit" options={{ presentation: 'modal', title: t.editProfile }} />
          <Stack.Screen name="church-add" options={{ presentation: 'modal', title: t.addChurch }} />
          <Stack.Screen name="people" options={{ title: t.peopleTitle, headerBackTitle: t.back }} />
          <Stack.Screen name="connections" options={{ title: t.connectionsTitle, headerBackTitle: t.back }} />
          <Stack.Screen name="user/[id]" options={{ title: '', headerBackTitle: t.back }} />
          <Stack.Screen name="messages" options={{ title: t.dmTitle, headerBackTitle: t.back }} />
          <Stack.Screen name="dm/[id]" options={{ title: '', headerBackTitle: t.back }} />
          <Stack.Screen name="report" options={{ presentation: 'modal', title: t.reportTitle }} />
          <Stack.Screen name="blocked" options={{ title: t.blockedTitle, headerBackTitle: t.back }} />
        </Stack>
        </MessagesProvider>
        </ProfileProvider>
      </GroupsProvider>
    </ActivityProvider>
  );
}

/** 알림을 눌러 앱이 열리면 해당 대화방으로 이동 */
function NotificationRouting() {
  useNotificationRouting();
  return null;
}
