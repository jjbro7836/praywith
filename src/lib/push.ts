import Constants from 'expo-constants';
import { isRunningInExpoGo } from 'expo';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { t } from './i18n';
import { supabase } from './supabase';

/**
 * 새 메시지 푸시 알림.
 * - 알림은 서버(Supabase)가 Expo 푸시 서버로 보냄 (7번 SQL의 notify_new_dm)
 * - 앱은 이 폰의 '푸시 토큰'을 서버에 등록만 함
 * - Expo Go에서는 푸시가 안 되므로(안드로이드는 오류까지 남) 아무것도 하지 않음.
 *   실제 앱(TestFlight·구글 테스트 빌드)에서만 동작
 */
const pushAvailable = Platform.OS !== 'web' && !isRunningInExpoGo();

type NotificationsModule = typeof import('expo-notifications');

let cached: NotificationsModule | null = null;
function notifications(): NotificationsModule | null {
  if (!pushAvailable) return null;
  // Expo Go에서 불러오기만 해도 경고가 날 수 있어 필요할 때만 불러옴
  if (!cached) cached = require('expo-notifications') as NotificationsModule;
  return cached;
}

/** 지금 보고 있는 대화방: 그 방의 새 메시지는 알림 배너를 띄우지 않음 */
let activeThreadId: string | null = null;
export function setActiveThread(id: string | null) {
  activeThreadId = id;
}

let handlerSet = false;
function ensureHandler(N: NotificationsModule) {
  if (handlerSet) return;
  handlerSet = true;
  N.setNotificationHandler({
    handleNotification: async (notification) => {
      const data = notification.request.content.data as { threadId?: string } | undefined;
      const inThisChat = Boolean(data?.threadId && data.threadId === activeThreadId);
      return {
        shouldShowBanner: !inThisChat,
        shouldShowList: !inThisChat,
        shouldPlaySound: !inThisChat,
        shouldSetBadge: false,
      };
    },
  });
}

let registered = false;

/**
 * 알림 허락을 받고 이 폰을 서버에 등록. 메시지 화면을 처음 열 때 부름
 * (앱을 켜자마자 묻지 않고, 메시지를 쓸 때 물어봄)
 */
export async function registerForPush() {
  const N = notifications();
  if (!N || registered) return;
  try {
    ensureHandler(N);
    if (Platform.OS === 'android') {
      await N.setNotificationChannelAsync('messages', {
        name: t.dmTitle,
        importance: N.AndroidImportance.HIGH,
      });
    }
    let { status } = await N.getPermissionsAsync();
    if (status !== 'granted') {
      ({ status } = await N.requestPermissionsAsync());
    }
    if (status !== 'granted') return;

    const projectId =
      (Constants.easConfig as { projectId?: string } | null | undefined)?.projectId ??
      (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;
    if (!projectId) return; // EAS 프로젝트를 만들기 전(eas init 전)에는 토큰을 받을 수 없음

    const { data: token } = await N.getExpoPushTokenAsync({ projectId });
    const { error } = await supabase.rpc('save_push_token', {
      push_token: token,
      device: Platform.OS === 'ios' ? 'ios' : 'android',
    });
    if (!error) registered = true;
  } catch {
    // 오프라인 등으로 실패하면 다음에 다시 시도
  }
}

/** 이 폰의 등록 해제 (계정 삭제 전에 부름) */
export async function unregisterPush() {
  const N = notifications();
  if (!N) return;
  try {
    const projectId = (Constants.easConfig as { projectId?: string } | null | undefined)?.projectId;
    if (!projectId) return;
    const { data: token } = await N.getExpoPushTokenAsync({ projectId });
    await supabase.rpc('remove_push_token', { push_token: token });
  } catch {
    // 무시
  } finally {
    registered = false;
  }
}

function openFromNotification(data: unknown) {
  const threadId = (data as { threadId?: string } | undefined)?.threadId;
  if (typeof threadId === 'string' && threadId) {
    router.push({ pathname: '/dm/[id]', params: { id: threadId } });
  }
}

/** 알림을 눌러 앱이 열리면 그 대화방으로 이동 */
export function useNotificationRouting() {
  useEffect(() => {
    const N = notifications();
    if (!N) return;
    ensureHandler(N);

    // 이미 알림 허락을 받은 폰이면 앱을 켤 때 등록 (토큰이 바뀌었을 수 있음)
    N.getPermissionsAsync()
      .then(({ status }) => {
        if (status === 'granted') registerForPush();
      })
      .catch(() => {});

    const last = N.getLastNotificationResponse();
    if (last) {
      openFromNotification(last.notification.request.content.data);
      N.clearLastNotificationResponse();
    }
    const sub = N.addNotificationResponseReceivedListener((response) => {
      openFromNotification(response.notification.request.content.data);
      N.clearLastNotificationResponse();
    });
    return () => sub.remove();
  }, []);
}
