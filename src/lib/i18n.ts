import { getLocales } from 'expo-localization';

// 처음부터 여러 언어를 넣을 수 있게 문구를 한곳에 모아둠. 새 언어는 아래에 추가.
const strings = {
  ko: {
    appName: 'PrayWith',
    tagline: '함께 기도해요',
    placeholder: '기도제목을 나눠주세요',
    post: '올리기',
    posting: '올리는 중…',
    anonymous: '이름 숨기기',
    pray: '기도할게요',
    prayed: '기도했어요',
    prayerCount: (n: number) => `${n}명이 기도했어요`,
    empty: '아직 기도제목이 없어요.\n첫 기도제목을 나눠주세요.',
    someone: '누군가',
    me: '나',
    loadError: '기도제목을 불러오지 못했어요.',
    postError: '올리지 못했어요. 다시 시도해주세요.',
    notConfigured: 'Supabase 연결 정보(.env)가 아직 없어요.',
    signingIn: '준비 중…',
    retry: '다시 시도',
  },
  en: {
    appName: 'PrayWith',
    tagline: 'Pray together',
    placeholder: 'Share a prayer request',
    post: 'Post',
    posting: 'Posting…',
    anonymous: 'Hide my name',
    pray: "I'll pray",
    prayed: 'Prayed',
    prayerCount: (n: number) => (n === 1 ? '1 person prayed' : `${n} people prayed`),
    empty: 'No prayer requests yet.\nBe the first to share one.',
    someone: 'Someone',
    me: 'Me',
    loadError: "Couldn't load prayer requests.",
    postError: "Couldn't post. Please try again.",
    notConfigured: 'Supabase settings (.env) are missing.',
    signingIn: 'Getting ready…',
    retry: 'Try again',
  },
} as const;

type Lang = keyof typeof strings;

const locale = getLocales()[0];

/** 기기 언어 태그, 예: ko-KR, en-US */
export const deviceLanguageTag = locale?.languageTag ?? 'en';
/** 기기 지역 코드, 예: KR, US */
export const deviceRegionCode = locale?.regionCode ?? null;

const lang: Lang = (locale?.languageCode ?? 'en') in strings ? (locale!.languageCode as Lang) : 'en';

export const t = strings[lang];

const dateFormatter = new Intl.DateTimeFormat(deviceLanguageTag, {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

export function formatDate(iso: string) {
  return dateFormatter.format(new Date(iso));
}
