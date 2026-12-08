import { supabase } from './supabase';

/** "기도했어요" 누르기 / 취소 */
export async function setPrayed(requestId: string, userId: string, prayed: boolean) {
  return prayed
    ? supabase.from('prayers').insert({ request_id: requestId })
    : supabase.from('prayers').delete().eq('request_id', requestId).eq('user_id', userId);
}

/** 한마디 남기기·수정 (null 이면 지우기). 기도했어요를 누른 뒤에만 가능 */
export async function setPrayerMessage(requestId: string, userId: string, message: string | null) {
  return supabase
    .from('prayers')
    .update({ message, updated_at: new Date().toISOString() })
    .eq('request_id', requestId)
    .eq('user_id', userId);
}
