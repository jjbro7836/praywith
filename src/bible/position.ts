import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';

import type { BiblePosition } from './index';

const KEY = 'praywith.bible.position.v1';
const DEFAULT: BiblePosition = { book: 1, chapter: 1, verse: 1 };

let current: BiblePosition | null = null;
const listeners = new Set<(p: BiblePosition) => void>();

/** 읽던 위치 저장 (폰에만 저장. 나중에 로그인하면 서버에도 저장) */
export function setBiblePosition(p: BiblePosition) {
  current = p;
  listeners.forEach((l) => l(p));
  AsyncStorage.setItem(KEY, JSON.stringify(p));
}

export function useBiblePosition() {
  const [pos, setPos] = useState<BiblePosition | null>(current);

  useEffect(() => {
    listeners.add(setPos);
    if (!current) {
      AsyncStorage.getItem(KEY).then((raw) => {
        let saved = DEFAULT;
        try {
          if (raw) saved = { ...DEFAULT, ...JSON.parse(raw) };
        } catch {
          // 깨진 값이면 처음부터
        }
        if (!current) {
          current = saved;
          setPos(saved);
        }
      });
    }
    return () => {
      listeners.delete(setPos);
    };
  }, []);

  return pos;
}
