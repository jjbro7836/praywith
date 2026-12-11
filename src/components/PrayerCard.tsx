import { Link, router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatDate, formatDay, t } from '../lib/i18n';
import { cardShadow, colors } from '../lib/theme';
import type { PrayerItem } from '../lib/types';
import { Avatar } from './Avatar';
import { PrayButton } from './PrayButton';

/** 동그라미에 쓸 이름 (익명이면 없음) */
export function avatarName(item: Pick<PrayerItem, 'is_anonymous' | 'author_name'>) {
  return item.is_anonymous ? null : item.author_name;
}

export function authorLabel(item: Pick<PrayerItem, 'is_mine' | 'is_anonymous' | 'author_name'>) {
  if (item.is_mine) return t.me;
  if (item.is_anonymous) return t.someone;
  return item.author_name || t.someone;
}

/** 이름이 공개된 다른 사람 글이면 이름·동그라미를 눌러 프로필로 */
export function canOpenAuthor(item: Pick<PrayerItem, 'author_id' | 'is_mine'>) {
  return !!item.author_id && !item.is_mine;
}

export function openAuthor(item: Pick<PrayerItem, 'author_id' | 'is_mine'>) {
  if (!canOpenAuthor(item)) return undefined;
  return () => router.push({ pathname: '/user/[id]', params: { id: item.author_id! } });
}

/** 피드와 '내 기도'에서 쓰는 기도제목 카드. 누르면 상세 화면으로 이동 */
export function PrayerCard(props: {
  item: PrayerItem;
  onTogglePray?: (item: PrayerItem) => void;
  /** 예: "+2명 새로 기도", "새 근황" */
  badge?: string | null;
  /** 그룹 화면 안에서는 그룹 이름을 다시 보여줄 필요 없음 */
  hideGroup?: boolean;
}) {
  const { item, onTogglePray, badge, hideGroup } = props;
  const meta = [
    item.update_count > 0 ? t.updateCount(item.update_count) : null,
    item.message_count > 0 ? t.messageCount(item.message_count) : null,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <Link href={{ pathname: '/prayer/[id]', params: { id: item.id } }} asChild>
      <Pressable style={styles.card}>
        <View style={styles.headerRow}>
          <Pressable onPress={openAuthor(item)} disabled={!canOpenAuthor(item)} hitSlop={4}>
            <Avatar name={avatarName(item)} />
          </Pressable>
          <View style={styles.authorBox}>
            <Text style={styles.author} numberOfLines={1} onPress={openAuthor(item)} suppressHighlighting>
              {authorLabel(item)}
            </Text>
            <Text style={styles.muted} numberOfLines={1}>
              {formatDate(item.created_at)}
              {item.edited_at ? ` · ${t.edited}` : ''}
              {!hideGroup && item.group_name ? `  ·  ${t.groupChip(item.group_name)}` : ''}
            </Text>
          </View>
          {badge ? <Text style={styles.newBadge}>{badge}</Text> : null}
        </View>
        {item.answered_at && (
          <Text style={styles.answered}>🙌 {t.answeredOn(formatDay(item.answered_at))}</Text>
        )}
        <Text style={styles.content} numberOfLines={6}>
          {item.content}
        </Text>
        <View style={styles.footer}>
          <View style={styles.footerText}>
            <Text style={styles.muted}>{t.prayerCount(item.prayer_count)}</Text>
            {meta ? <Text style={styles.muted}>{meta}</Text> : null}
          </View>
          {onTogglePray && (
            <PrayButton prayed={item.prayed_by_me} onPress={() => onTogglePray(item)} />
          )}
        </View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: colors.card, borderRadius: 18, padding: 16, gap: 12, ...cardShadow },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  authorBox: { flex: 1, gap: 1 },
  author: { fontSize: 15, fontWeight: '700', color: colors.text },
  content: { fontSize: 16, lineHeight: 25, color: colors.text },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  footerText: { gap: 2, flexShrink: 1 },
  muted: { fontSize: 13, color: colors.muted, fontWeight: '400' },
  answered: {
    alignSelf: 'flex-start',
    backgroundColor: colors.answeredBg,
    color: colors.answered,
    fontWeight: '600',
    fontSize: 13,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    overflow: 'hidden',
  },
  newBadge: {
    backgroundColor: colors.newBg,
    color: colors.newText,
    fontWeight: '700',
    fontSize: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    overflow: 'hidden',
  },
});
