/** prayer_feed 뷰 한 줄 */
export type PrayerItem = {
  id: string;
  content: string;
  is_anonymous: boolean;
  is_mine: boolean;
  author_name: string | null;
  prayer_count: number;
  message_count: number;
  prayed_by_me: boolean;
  my_message: string | null;
  my_prayed_at: string | null;
  update_count: number;
  last_update_at: string | null;
  answered_at: string | null;
  edited_at: string | null;
  created_at: string;
  visibility: 'public' | 'group';
  group_id: string | null;
  group_name: string | null;
  /** 익명 글이면 null */
  author_id: string | null;
  author_avatar_url: string | null;
};

/** my_groups 뷰 한 줄 (내가 속한 그룹) */
export type Group = {
  id: string;
  name: string;
  invite_code: string;
  created_at: string;
  role: 'owner' | 'member';
  member_count: number;
};

/** prayer_updates 한 줄 (근황) */
export type PrayerUpdate = {
  id: string;
  request_id: string;
  content: string;
  created_at: string;
};

/** prayer_messages 뷰 한 줄 (한마디) */
export type PrayerMessage = {
  request_id: string;
  user_id: string;
  message: string;
  created_at: string;
  updated_at: string;
  is_mine: boolean;
  author_name: string | null;
  author_avatar_url: string | null;
};

export type ChurchKind = 'church' | 'mission' | 'campus' | 'other';
export type Visibility = 'public' | 'connections' | 'private';

/** search_churches 결과 한 줄 */
export type ChurchSearchResult = {
  id: string;
  name: string;
  region: string;
  kind: ChurchKind;
  member_count: number;
};

/** church_history 뷰 한 줄 (교회 이력) */
export type ChurchHistory = {
  id: string;
  user_id: string;
  church_id: string;
  church_name: string;
  region: string;
  kind: ChurchKind;
  department: string | null;
  start_year: number;
  end_year: number | null;
  visibility: Visibility;
  created_at: string;
};

/** suggest_people 결과 한 줄 */
export type Suggestion = {
  user_id: string;
  display_name: string;
  bio: string | null;
  church_name: string;
  department: string | null;
  overlap_start: number;
  overlap_end: number;
  same_department: boolean;
  avatar_url: string | null;
};

export type ConnectionState = 'connected' | 'sent' | 'received';

/** my_connections 뷰 한 줄 */
export type Connection = {
  user_id: string;
  display_name: string | null;
  bio: string | null;
  status: 'pending' | 'accepted';
  state: ConnectionState;
  created_at: string;
  responded_at: string | null;
  avatar_url: string | null;
};

/** my_dm_threads 뷰 한 줄 (대화 목록) */
export type DmThread = {
  id: string;
  other_id: string;
  other_name: string | null;
  other_avatar_url: string | null;
  status: 'active' | 'request';
  is_incoming_request: boolean;
  is_outgoing_request: boolean;
  created_at: string;
  last_message_at: string | null;
  last_message: string | null;
  last_is_mine: boolean;
  unread_count: number;
};

/** dm_messages 한 줄 */
export type DmMessage = {
  id: string;
  thread_id: string;
  sender_id: string;
  body: string;
  created_at: string;
};

/** my_blocks 뷰 한 줄 */
export type BlockedUser = {
  user_id: string;
  display_name: string | null;
  avatar_url: string | null;
  created_at: string;
};

export type ReportReason = 'spam' | 'proselytizing' | 'harassment' | 'inappropriate' | 'other';
