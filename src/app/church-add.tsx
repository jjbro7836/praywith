import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from 'react-native';

import { Chips } from '../components/Chips';
import { deviceRegionCode, t } from '../lib/i18n';
import { createChurch, deleteMembership, saveMembership, searchChurches } from '../lib/people';
import { useMyProfile } from '../lib/profile';
import { colors } from '../lib/theme';
import type { ChurchKind, ChurchSearchResult, Visibility } from '../lib/types';

type Picked = { id: string | null; name: string; region: string; kind: ChurchKind };

const THIS_YEAR = new Date().getFullYear();

/** 교회·선교회 이력 추가/수정. 먼저 목록에서 찾고, 없으면 새로 등록 */
export default function ChurchAddScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { churches, refresh } = useMyProfile();
  const editing = id ? churches.find((c) => c.id === id) : undefined;

  const [picked, setPicked] = useState<Picked | null>(
    editing ? { id: editing.church_id, name: editing.church_name, region: editing.region, kind: editing.kind } : null,
  );
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ChurchSearchResult[]>([]);
  const [searching, setSearching] = useState(false);

  const [department, setDepartment] = useState(editing?.department ?? '');
  const [startYear, setStartYear] = useState(editing ? String(editing.start_year) : '');
  const [endYear, setEndYear] = useState(editing?.end_year ? String(editing.end_year) : '');
  const [stillThere, setStillThere] = useState(editing ? editing.end_year == null : false);
  const [visibility, setVisibility] = useState<Visibility>(editing?.visibility ?? 'public');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 입력이 멈추면 검색
  useEffect(() => {
    const q = query.trim();
    if (!q) {
      setResults([]);
      return;
    }
    setSearching(true);
    const timer = setTimeout(async () => {
      const { churches: found } = await searchChurches(q);
      setResults(found);
      setSearching(false);
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  const exact = results.some(
    (r) => r.name.replace(/\s/g, '').toLowerCase() === query.replace(/\s/g, '').toLowerCase(),
  );

  const save = async () => {
    if (!picked || saving) return;
    const start = Number(startYear);
    const end = stillThere ? null : endYear ? Number(endYear) : start;
    const valid = (y: number) => Number.isInteger(y) && y >= 1900 && y <= THIS_YEAR + 1;
    if (!valid(start) || (end != null && (!valid(end) || end < start))) {
      setError(t.yearError);
      return;
    }
    if (picked.id == null && (!picked.name.trim() || !picked.region.trim())) return;

    setSaving(true);
    setError(null);
    let churchId = picked.id;
    if (churchId == null) {
      const created = await createChurch({ ...picked, countryCode: deviceRegionCode });
      if (created.error || !created.id) {
        setSaving(false);
        // 같은 이름·지역이 이미 있으면 목록에서 고르도록 검색 화면으로
        if (created.error?.code === '23505') {
          setPicked(null);
          setQuery(picked.name);
          return;
        }
        setError(`${t.postError}\n(${created.error?.message ?? ''})`);
        return;
      }
      churchId = created.id;
    }
    const { error: saveError } = await saveMembership(
      { church_id: churchId, department: department.trim() || null, start_year: start, end_year: end, visibility },
      editing?.id,
    );
    setSaving(false);
    if (saveError) {
      setError(`${t.postError}\n(${saveError.message})`);
      return;
    }
    await refresh();
    router.back();
  };

  const remove = () => {
    if (!editing) return;
    Alert.alert(t.deleteChurchConfirm(editing.church_name), undefined, [
      { text: t.cancel, style: 'cancel' },
      {
        text: t.remove,
        style: 'destructive',
        onPress: async () => {
          const { error: deleteError } = await deleteMembership(editing.id);
          if (deleteError) {
            Alert.alert(t.postError, deleteError.message);
            return;
          }
          await refresh();
          router.back();
        },
      },
    ]);
  };

  // 1단계: 찾기
  if (!picked) {
    return (
      <ScrollView style={styles.safe} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <Text style={styles.label}>{t.searchChurch}</Text>
        <TextInput
          style={styles.input}
          value={query}
          onChangeText={setQuery}
          placeholder={t.searchChurchPlaceholder}
          placeholderTextColor={colors.placeholder}
          autoFocus
          maxLength={80}
        />
        {searching && <ActivityIndicator style={styles.spinner} />}
        <View style={styles.results}>
          {results.map((r) => (
            <Pressable
              key={r.id}
              style={styles.result}
              onPress={() => setPicked({ id: r.id, name: r.name, region: r.region, kind: r.kind })}
            >
              <View style={styles.resultTexts}>
                <Text style={styles.resultName}>{r.name}</Text>
                <Text style={styles.hint}>{[r.region, t.churchPeople(r.member_count)].filter(Boolean).join(' · ')}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.muted} />
            </Pressable>
          ))}
          {query.trim() !== '' && !searching && !exact && (
            <Pressable
              style={[styles.result, styles.newRow]}
              onPress={() => setPicked({ id: null, name: query.trim(), region: '', kind: 'church' })}
            >
              <Ionicons name="add-circle-outline" size={20} color={colors.primary} />
              <Text style={styles.newText}>{t.notInList(query.trim())}</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    );
  }

  // 2단계: 기간·부서·공개 범위
  const kindChips = [
    { key: 'church', label: t.kindChurch },
    { key: 'mission', label: t.kindMission },
    { key: 'campus', label: t.kindCampus },
    { key: 'other', label: t.kindOther },
  ];
  const visOptions: { key: Visibility; label: string; hint: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { key: 'public', label: t.visPublic, hint: t.visPublicHint, icon: 'earth-outline' },
    { key: 'connections', label: t.visConnections, hint: t.visConnectionsHint, icon: 'people-outline' },
    { key: 'private', label: t.visPrivate, hint: t.visPrivateHint, icon: 'lock-closed-outline' },
  ];
  const canSave =
    !saving && startYear.length === 4 && (picked.id != null || (picked.name.trim() !== '' && picked.region.trim() !== ''));

  return (
    <ScrollView style={styles.safe} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
      {picked.id ? (
        <View style={styles.pickedCard}>
          <View style={styles.resultTexts}>
            <Text style={styles.resultName}>{picked.name}</Text>
            {picked.region ? <Text style={styles.hint}>{picked.region}</Text> : null}
          </View>
          <Pressable onPress={() => setPicked(null)} hitSlop={8}>
            <Text style={styles.link}>{t.change}</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>{t.newChurchTitle}</Text>
          <Text style={styles.label}>{t.churchName}</Text>
          <TextInput
            style={styles.input}
            value={picked.name}
            onChangeText={(v) => setPicked({ ...picked, name: v })}
            maxLength={80}
          />
          <Text style={styles.label}>{t.region}</Text>
          <TextInput
            style={styles.input}
            value={picked.region}
            onChangeText={(v) => setPicked({ ...picked, region: v })}
            placeholder={t.regionPlaceholder}
            placeholderTextColor={colors.placeholder}
            maxLength={40}
            autoFocus
          />
          <Text style={styles.hint}>{t.regionHint}</Text>
          <Chips chips={kindChips} selected={picked.kind} onSelect={(k) => setPicked({ ...picked, kind: k as ChurchKind })} />
        </View>
      )}

      <Text style={styles.label}>{t.department}</Text>
      <TextInput
        style={styles.input}
        value={department}
        onChangeText={setDepartment}
        placeholder={t.departmentPlaceholder}
        placeholderTextColor={colors.placeholder}
        maxLength={40}
      />

      <Text style={styles.label}>{t.years}</Text>
      <View style={styles.yearRow}>
        <TextInput
          style={[styles.input, styles.year]}
          value={startYear}
          onChangeText={(v) => setStartYear(v.replace(/\D/g, ''))}
          placeholder={t.startYear}
          placeholderTextColor={colors.placeholder}
          keyboardType="number-pad"
          maxLength={4}
        />
        <Text style={styles.tilde}>~</Text>
        <TextInput
          style={[styles.input, styles.year, stillThere && styles.disabled]}
          value={stillThere ? t.present : endYear}
          onChangeText={(v) => setEndYear(v.replace(/\D/g, ''))}
          placeholder={t.endYear}
          placeholderTextColor={colors.placeholder}
          keyboardType="number-pad"
          maxLength={4}
          editable={!stillThere}
        />
      </View>
      <View style={styles.switchRow}>
        <Text style={styles.switchLabel}>{t.stillThere}</Text>
        <Switch value={stillThere} onValueChange={setStillThere} trackColor={{ true: colors.primary }} />
      </View>

      <Text style={styles.label}>{t.visibilityLabel}</Text>
      <View style={styles.section}>
        {visOptions.map((o) => {
          const on = visibility === o.key;
          return (
            <Pressable key={o.key} style={styles.visRow} onPress={() => setVisibility(o.key)}>
              <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={20} color={on ? colors.primary : colors.muted} />
              <View style={styles.resultTexts}>
                <Text style={styles.visLabel}>
                  <Ionicons name={o.icon} size={14} /> {o.label}
                </Text>
                <Text style={styles.hint}>{o.hint}</Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      {error && <Text style={styles.error}>{error}</Text>}
      <Pressable style={[styles.button, !canSave && styles.disabled]} onPress={save} disabled={!canSave}>
        <Text style={styles.buttonText}>{saving ? t.saving : t.save}</Text>
      </Pressable>
      {editing && (
        <Pressable onPress={remove} style={styles.removeButton} hitSlop={8}>
          <Text style={styles.removeText}>{t.remove}</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  body: { padding: 20, gap: 10, paddingBottom: 60 },
  label: { fontSize: 14, fontWeight: '600', color: colors.text, marginTop: 6 },
  input: {
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 17,
    color: colors.text,
  },
  hint: { fontSize: 13, color: colors.muted, lineHeight: 19 },
  spinner: { marginTop: 8 },
  results: { backgroundColor: colors.card, borderRadius: 14, overflow: 'hidden' },
  result: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  resultTexts: { flex: 1, gap: 2 },
  resultName: { fontSize: 16, fontWeight: '600', color: colors.text },
  newRow: { borderBottomWidth: 0 },
  newText: { fontSize: 15, fontWeight: '600', color: colors.primary },
  pickedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: 14,
  },
  link: { color: colors.primary, fontWeight: '600', fontSize: 14 },
  section: { backgroundColor: colors.card, borderRadius: 14, padding: 14, gap: 8 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: colors.text },
  yearRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  year: { flex: 1, minWidth: 0, width: 0, textAlign: 'center' },
  tilde: { fontSize: 18, color: colors.muted },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  switchLabel: { fontSize: 15, color: colors.text },
  visRow: { flexDirection: 'row', gap: 10, paddingVertical: 6 },
  visLabel: { fontSize: 15, fontWeight: '600', color: colors.text },
  error: { fontSize: 13, color: colors.danger },
  button: { marginTop: 12, backgroundColor: colors.primary, paddingVertical: 14, borderRadius: 12, alignItems: 'center' },
  buttonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
  disabled: { opacity: 0.4 },
  removeButton: { alignSelf: 'center', marginTop: 8 },
  removeText: { color: colors.danger, fontSize: 15, fontWeight: '600' },
});
