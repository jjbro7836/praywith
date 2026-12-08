import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatDate, formatDay, t } from '../lib/i18n';
import { colors } from '../lib/theme';
import type { PrayerItem } from '../lib/types';
import { PrayButton } from './PrayButton';

export function authorLabel(item: Pick<PrayerItem, 'is_mine' | 'is_anonymous' | 'author_name'>) {
  if (item.is_mine) return t.me;
  if (item.is_anonymous) return t.someone;
  return item.author_name || t.someone;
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
          <Text style={styles.author} numberOfLines={1}>
            {authorLabel(item)}
            <Text style={styles.muted}>
              {'  ·  ' + formatDate(item.created_at)}
              {item.edited_at ? ` · ${t.edited}` : ''}
            </Text>
          </Text>
          {badge ? <Text style={styles.newBadge}>{badge}</Text> : null}
        </View>
        {!hideGroup && item.group_name ? (
          <Text style={styles.group} numberOfLines={1}>
            {t.groupChip(item.group_name)}
          </Text>
        ) : null}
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
  card: { backgroundColor: colors.card, borderRadius: 16, padding: 16, gap: 10 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  author: { flexShrink: 1, fontSize: 14, fontWeight: '600', color: colors.text },
  content: { fontSize: 16, lineHeight: 24, color: colors.text },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  footerText: { gap: 2, flexShrink: 1 },
  muted: { fontSize: 13, color: colors.muted, fontWeight: '400' },
  group: { fontSize: 12, color: colors.primary, fontWeight: '600', marginTop: -4 },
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
