import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type ListViewToken,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  BIBLE_ATTRIBUTION,
  getBook,
  getChapter,
  isMergedVerse,
  nextChapter,
  prevChapter,
} from '../../bible';
import { setBiblePosition, useBiblePosition } from '../../bible/position';
import { deviceLanguageTag, t } from '../../lib/i18n';
import { colors } from '../../lib/theme';

type Page = { key: string; verse: number; text: string } | { key: 'end'; verse: 0; text: '' };

const isKorean = deviceLanguageTag.startsWith('ko');
const bookName = (n: number) => (isKorean ? getBook(n).ko : getBook(n).en);

/** 말씀 탭: 한 화면에 한 절씩 위로 넘기며 읽기. 장 끝에서 다음 장으로 */
export default function BibleScreen() {
  const pos = useBiblePosition();
  const [height, setHeight] = useState(0);
  const listRef = useRef<FlatList<Page>>(null);
  const [current, setCurrent] = useState(1);

  const pages = useMemo<Page[]>(() => {
    if (!pos) return [];
    const verses = getChapter(pos.book, pos.chapter);
    const list: Page[] = [];
    verses.forEach((text, i) => {
      if (!isMergedVerse(text)) list.push({ key: String(i + 1), verse: i + 1, text });
    });
    list.push({ key: 'end', verse: 0, text: '' });
    return list;
  }, [pos?.book, pos?.chapter]); // eslint-disable-line react-hooks/exhaustive-deps

  const startIndex = useMemo(() => {
    if (!pos) return 0;
    const i = pages.findIndex((p) => p.verse >= pos.verse);
    return i < 0 ? 0 : i;
  }, [pages]); // eslint-disable-line react-hooks/exhaustive-deps

  // 장이 바뀌면 처음(또는 저장된 절)으로
  useEffect(() => {
    if (height && pages.length) {
      listRef.current?.scrollToOffset({ offset: startIndex * height, animated: false });
      setCurrent(pages[startIndex]?.verse || 1);
    }
  }, [pages, height]); // eslint-disable-line react-hooks/exhaustive-deps

  const onViewable = useRef(({ viewableItems }: { viewableItems: ListViewToken[] }) => {
    const first = viewableItems[0]?.item as Page | undefined;
    if (first && first.verse > 0) setCurrent(first.verse);
  }).current;

  // 지금 보는 절을 저장 (앱을 다시 열면 여기서부터)
  useEffect(() => {
    if (pos && current !== pos.verse) {
      const timer = setTimeout(() => setBiblePosition({ ...pos, verse: current }), 400);
      return () => clearTimeout(timer);
    }
  }, [current]); // eslint-disable-line react-hooks/exhaustive-deps

  const goTo = useCallback((target: { book: number; chapter: number } | null) => {
    if (target) setBiblePosition({ ...target, verse: 1 });
  }, []);

  const onLayout = (e: LayoutChangeEvent) => setHeight(Math.round(e.nativeEvent.layout.height));

  if (!pos) return <ActivityIndicator style={styles.loading} />;

  const next = nextChapter(pos);
  const prev = prevChapter(pos);
  const total = getChapter(pos.book, pos.chapter).length;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => goTo(prev)} disabled={!prev} hitSlop={10} style={!prev && styles.hidden}>
          <Ionicons name="chevron-back" size={22} color={colors.muted} />
        </Pressable>
        <Pressable style={styles.titleButton} onPress={() => router.push('/bible-picker')} hitSlop={6}>
          <Text style={styles.title}>{t.chapterLabel(bookName(pos.book), pos.chapter)}</Text>
          <Ionicons name="chevron-down" size={16} color={colors.text} />
        </Pressable>
        <Pressable onPress={() => goTo(next)} disabled={!next} hitSlop={10} style={!next && styles.hidden}>
          <Ionicons name="chevron-forward" size={22} color={colors.muted} />
        </Pressable>
      </View>
      <View style={styles.progressTrack}>
        <View style={[styles.progressFill, { width: `${Math.min(100, (current / total) * 100)}%` }]} />
      </View>

      <View style={styles.flex} onLayout={onLayout}>
        {height > 0 && (
          <FlatList
            ref={listRef}
            data={pages}
            keyExtractor={(p) => p.key}
            pagingEnabled
            showsVerticalScrollIndicator={false}
            decelerationRate="fast"
            getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
            initialScrollIndex={startIndex}
            onViewableItemsChanged={onViewable}
            viewabilityConfig={{ itemVisiblePercentThreshold: 60 }}
            windowSize={5}
            renderItem={({ item, index }) =>
              item.key === 'end' ? (
                <View style={[styles.page, { height }]}>
                  <Text style={styles.doneText}>
                    {next ? t.chapterDone(bookName(pos.book), pos.chapter) : t.bibleEnd}
                  </Text>
                  {next && (
                    <Pressable style={styles.nextButton} onPress={() => goTo(next)}>
                      <Text style={styles.nextText}>{t.nextChapter(bookName(next.book), next.chapter)}</Text>
                    </Pressable>
                  )}
                  <Pressable style={styles.prayButton} onPress={() => router.navigate('/prayers')}>
                    <Text style={styles.prayText}>{t.goPray}</Text>
                  </Pressable>
                  <Text style={styles.attribution}>{BIBLE_ATTRIBUTION}</Text>
                </View>
              ) : (
                <View style={[styles.page, { height }]}>
                  <Text style={styles.ref}>
                    {bookName(pos.book)} {pos.chapter}:{item.verse}
                  </Text>
                  <Text style={styles.verse} selectable lineBreakStrategyIOS="hangul-word">
                    {item.text}
                  </Text>
                  {index === 0 && pos.verse <= 1 && <Text style={styles.hint}>↑ {t.swipeHint}</Text>}
                </View>
              )
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  loading: { marginTop: 80 },
  hidden: { opacity: 0 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  titleButton: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  title: { fontSize: 17, fontWeight: '800', color: colors.text },
  progressTrack: { height: 2, backgroundColor: colors.border, marginHorizontal: 16, borderRadius: 1 },
  progressFill: { height: 2, backgroundColor: colors.primary, borderRadius: 1 },
  page: { justifyContent: 'center', paddingHorizontal: 28, gap: 18 },
  ref: { fontSize: 14, fontWeight: '700', color: colors.primary, letterSpacing: 0.3 },
  verse: { fontSize: 25, lineHeight: 40, color: colors.text, fontWeight: '500' },
  hint: { fontSize: 13, color: colors.placeholder, marginTop: 24 },
  doneText: { fontSize: 20, fontWeight: '700', color: colors.text, textAlign: 'center' },
  nextButton: {
    backgroundColor: colors.primary,
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
  },
  nextText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  prayButton: {
    borderWidth: 1.5,
    borderColor: colors.primary,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: 'center',
  },
  prayText: { color: colors.primary, fontSize: 15, fontWeight: '700' },
  attribution: { fontSize: 11, color: colors.placeholder, textAlign: 'center', marginTop: 12 },
});
