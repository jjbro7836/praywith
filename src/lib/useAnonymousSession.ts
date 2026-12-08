import type { Session } from '@supabase/supabase-js';
import { useCallback, useEffect, useState } from 'react';
import { getCalendars } from 'expo-localization';

import { deviceLanguageTag, deviceRegionCode } from './i18n';
import { isSupabaseConfigured, supabase } from './supabase';

/**
 * 가입 없이 바로 쓰도록 익명 계정으로 자동 로그인.
 * 나중에 소셜 로그인(애플·구글)을 붙이면 이 익명 계정에 연결(병합)한다.
 */
export function useAnonymousSession() {
  const [session, setSession] = useState<Session | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const start = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const { data } = await supabase.auth.getSession();
    if (data.session) {
      setSession(data.session);
      setLoading(false);
      return;
    }
    const { data: signIn, error: signInError } = await supabase.auth.signInAnonymously();
    if (signInError || !signIn.session) {
      setError(signInError?.message ?? 'sign-in failed');
      setLoading(false);
      return;
    }
    setSession(signIn.session);
    // 해외 대비: 처음 들어온 사용자의 언어·지역·시간대를 프로필에 기록
    await supabase
      .from('profiles')
      .update({
        locale: deviceLanguageTag,
        country_code: deviceRegionCode && /^[A-Z]{2}$/.test(deviceRegionCode) ? deviceRegionCode : null,
        time_zone: getCalendars()[0]?.timeZone ?? null,
      })
      .eq('id', signIn.session.user.id);
    setLoading(false);
  }, []);

  useEffect(() => {
    start();
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, [start]);

  return { session, error, loading, retry: start };
}
