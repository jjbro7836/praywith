import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { Centered } from '../components/Centered';
import { ActivityProvider } from '../lib/activity';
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
      <Stack
        screenOptions={{
          headerTintColor: colors.primary,
          headerTitleStyle: { color: colors.text },
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="prayer/[id]" options={{ title: t.detail, headerBackTitle: t.tabFeed }} />
        <Stack.Screen name="write" options={{ presentation: 'modal', title: t.write }} />
      </Stack>
    </ActivityProvider>
  );
}
