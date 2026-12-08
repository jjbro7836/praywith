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
};
