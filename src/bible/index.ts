import { loadBook } from './loaders';
import booksJson from './data/books.json';

export type BibleBook = {
  n: number;
  code: string;
  ko: string;
  en: string;
  chapters: number;
  nt: boolean;
};

export const BOOKS = booksJson as BibleBook[];

export const BIBLE_ATTRIBUTION = '성경전서 개역한글판 © 대한성서공회';

const cache = new Map<number, string[][]>();

/** 한 장의 절 목록. 책 데이터는 처음 열 때 한 번만 불러옴 */
export function getChapter(book: number, chapter: number): string[] {
  let data = cache.get(book);
  if (!data) {
    data = loadBook(book);
    cache.set(book, data);
  }
  return data[chapter - 1] ?? [];
}

export function getBook(book: number) {
  return BOOKS[book - 1];
}

/** 인쇄본처럼 앞 절에 합쳐진 절 "(18절에 포함되어 있음)" */
export function isMergedVerse(text: string) {
  return /^\(\d+절에 포함되어 있음\)$/.test(text);
}

export type BiblePosition = { book: number; chapter: number; verse: number };

/** 다음 장 (마지막 책의 마지막 장이면 null) */
export function nextChapter(pos: { book: number; chapter: number }) {
  const b = getBook(pos.book);
  if (pos.chapter < b.chapters) return { book: pos.book, chapter: pos.chapter + 1 };
  if (pos.book < BOOKS.length) return { book: pos.book + 1, chapter: 1 };
  return null;
}

export function prevChapter(pos: { book: number; chapter: number }) {
  if (pos.chapter > 1) return { book: pos.book, chapter: pos.chapter - 1 };
  if (pos.book > 1) return { book: pos.book - 1, chapter: getBook(pos.book - 1).chapters };
  return null;
}
