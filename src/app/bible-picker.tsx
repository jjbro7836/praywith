import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { Chips } from '../components/Chips';
import { BOOKS, type BibleBook } from '../bible';
import { setBiblePosition, useBiblePosition } from '../bible/position';
import { deviceLanguageTag, t } from '../lib/i18n';
import { colors } from '../lib/theme';

const isKorean = deviceLanguageTag.startsWith('ko');

/** 책 → 장 고르기 */
export default function BiblePicker() {
  const pos = useBiblePosition();
  const currentBook = pos ? BOOKS[pos.book - 1] : BOOKS[0];
  const [testament, setTestament] = useState<'ot' | 'nt'>(currentBook.nt ? 'nt' : 'ot');
  const [open, setOpen] = useState<number | null>(currentBook.n);

  // 읽던 위치를 늦게 불러온 경우에도 그 책을 펼쳐 보여줌
  useEffect(() => {
    if (pos) {
      setTestament(BOOKS[pos.book - 1].nt ? 'nt' : 'ot');
      setOpen(pos.book);
    }
  }, [pos?.book]); // eslint-disable-line react-hooks/exhaustive-deps

  const books = BOOKS.filter((b) => b.nt === (testament === 'nt'));

  const choose = (book: BibleBook, chapter: number) => {
    setBiblePosition({ book: book.n, chapter, verse: 1 });
    router.back();
  };

  return (
    <View style={styles.flex}>
      <View style={styles.top}>
        <Chips
          chips={[
            { key: 'ot', label: t.oldTestament },
            { key: 'nt', label: t.newTestament },
          ]}
          selected={testament}
          onSelect={(k) => setTestament(k as 'ot' | 'nt')}
        />
      </View>
      <FlatList
        data={books}
        keyExtractor={(b) => b.code}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <View style={styles.bookBox}>
            <Pressable style={styles.bookRow} onPress={() => setOpen(open === item.n ? null : item.n)}>
              <Text style={[styles.bookName, pos?.book === item.n && styles.current]}>
                {isKorean ? item.ko : item.en}
              </Text>
              <Text style={styles.muted}>{item.chapters}</Text>
            </Pressable>
            {open === item.n && (
              <View style={styles.grid}>
                {Array.from({ length: item.chapters }, (_, i) => i + 1).map((ch) => {
                  const on = pos?.book === item.n && pos?.chapter === ch;
                  return (
                    <Pressable key={ch} style={[styles.cell, on && styles.cellOn]} onPress={() => choose(item, ch)}>
                      <Text style={[styles.cellText, on && styles.cellTextOn]}>{ch}</Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </View>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: colors.background },
  top: { padding: 16, paddingBottom: 8 },
  list: { paddingHorizontal: 16, paddingBottom: 40 },
  bookBox: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  bookRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14 },
  bookName: { fontSize: 17, color: colors.text, fontWeight: '600' },
  current: { color: colors.primary },
  muted: { fontSize: 13, color: colors.muted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 14 },
  cell: {
    width: 48,
    height: 44,
    borderRadius: 10,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cellOn: { backgroundColor: colors.primary },
  cellText: { fontSize: 15, color: colors.text, fontWeight: '600' },
  cellTextOn: { color: '#FFFFFF' },
});
