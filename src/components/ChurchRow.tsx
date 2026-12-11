import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { t } from '../lib/i18n';
import { colors } from '../lib/theme';
import type { ChurchHistory, ChurchKind, Visibility } from '../lib/types';

const KIND_ICON: Record<ChurchKind, keyof typeof Ionicons.glyphMap> = {
  church: 'business-outline',
  mission: 'globe-outline',
  campus: 'school-outline',
  other: 'people-outline',
};

const VIS_ICON: Record<Visibility, keyof typeof Ionicons.glyphMap> = {
  public: 'earth-outline',
  connections: 'people-outline',
  private: 'lock-closed-outline',
};

/** 교회 이력 한 줄. showVisibility 는 내 이력에서만 */
export function ChurchRow(props: { item: ChurchHistory; showVisibility?: boolean; onPress?: () => void }) {
  const { item } = props;
  const sub = [item.department, t.yearRange(item.start_year, item.end_year)].filter(Boolean).join(' · ');
  return (
    <Pressable style={styles.row} onPress={props.onPress} disabled={!props.onPress}>
      <View style={styles.icon}>
        <Ionicons name={KIND_ICON[item.kind]} size={18} color={colors.primary} />
      </View>
      <View style={styles.texts}>
        <Text style={styles.name} numberOfLines={1}>
          {item.church_name}
          {item.region ? <Text style={styles.region}>{`  ${item.region}`}</Text> : null}
        </Text>
        <Text style={styles.sub} numberOfLines={1}>
          {sub}
        </Text>
      </View>
      {props.showVisibility && <Ionicons name={VIS_ICON[item.visibility]} size={16} color={colors.muted} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 },
  icon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  texts: { flex: 1, gap: 2 },
  name: { fontSize: 16, fontWeight: '600', color: colors.text },
  region: { fontSize: 13, fontWeight: '400', color: colors.muted },
  sub: { fontSize: 13, color: colors.muted },
});
