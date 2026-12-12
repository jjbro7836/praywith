import { supabase } from './supabase';
import type { ChurchKind, ChurchSearchResult, Connection, ConnectionState, Suggestion, Visibility } from './types';

/** 교회·선교회 이름으로 찾기 (띄어쓰기 무시) */
export async function searchChurches(q: string) {
  const { data, error } = await supabase.rpc('search_churches', { q });
  return { churches: (data ?? []) as ChurchSearchResult[], error };
}

/** 목록에 없는 교회·선교회 새로 등록 → id */
export async function createChurch(input: { name: string; region: string; kind: ChurchKind; countryCode: string | null }) {
  const { data, error } = await supabase
    .from('churches')
    .insert({
      name: input.name.trim(),
      region: input.region.trim(),
      kind: input.kind,
      country_code: input.countryCode,
    })
    .select('id')
    .single();
  return { id: (data?.id as string | undefined) ?? null, error };
}

export type MembershipInput = {
  church_id: string;
  department: string | null;
  start_year: number;
  end_year: number | null;
  visibility: Visibility;
};

export async function saveMembership(input: MembershipInput, id?: string) {
  const { error } = id
    ? await supabase.from('church_memberships').update(input).eq('id', id)
    : await supabase.from('church_memberships').insert(input);
  return { error };
}

export async function deleteMembership(id: string) {
  const { error } = await supabase.from('church_memberships').delete().eq('id', id);
  return { error };
}

export async function loadSuggestions() {
  const { data, error } = await supabase.rpc('suggest_people');
  return { suggestions: (data ?? []) as Suggestion[], error };
}

export async function loadConnections() {
  const { data, error } = await supabase.from('my_connections').select('*').order('created_at', { ascending: false });
  return { connections: (data ?? []) as Connection[], error };
}

/** 연결 요청. 상대가 이미 나에게 요청했으면 바로 연결됨 → 결과 상태 */
export async function requestConnection(target: string) {
  const { data, error } = await supabase.rpc('request_connection', { target });
  const state: ConnectionState | null = error ? null : data === 'accepted' ? 'connected' : 'sent';
  return { state, error };
}

export async function acceptConnection(requester: string) {
  const { error } = await supabase.rpc('accept_connection', { requester });
  return { error };
}

/** 요청 취소, 거절, 연결 끊기 */
export async function removeConnection(other: string) {
  const { error } = await supabase.rpc('remove_connection', { other });
  return { error };
}
