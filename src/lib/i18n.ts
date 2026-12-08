import { getLocales } from 'expo-localization';

// 처음부터 여러 언어를 넣을 수 있게 문구를 한곳에 모아둠. 새 언어는 아래에 추가.
const strings = {
  ko: {
    appName: 'PrayWith',
    tagline: '함께 기도해요',
    // 탭
    tabFeed: '기도',
    tabMine: '내 기도',
    tabMe: '나',
    // 올리기·수정
    write: '기도제목 올리기',
    editTitle: '기도제목 수정',
    placeholder: '기도제목을 나눠주세요',
    post: '올리기',
    posting: '올리는 중…',
    save: '저장',
    saving: '저장 중…',
    cancel: '취소',
    anonymous: '이름 숨기기',
    visibilityPublic: '🌏 전체 공개 · 누구나 보고 함께 기도할 수 있어요',
    // 피드·카드
    pray: '기도할게요',
    prayed: '기도했어요',
    prayerCount: (n: number) => `${n}명이 기도했어요`,
    messageCount: (n: number) => `한마디 ${n}`,
    updateCount: (n: number) => `근황 ${n}`,
    answered: '응답됨',
    answeredOn: (d: string) => `${d} 응답됨`,
    edited: '수정됨',
    empty: '아직 기도제목이 없어요.\n첫 기도제목을 나눠주세요.',
    someone: '누군가',
    me: '나',
    // 상세
    detail: '기도제목',
    updatesTitle: '작성자 근황',
    updatesTag: '글쓴이만 작성',
    updatesHint: '기도제목을 올린 사람이 그 뒤 소식을 덧붙여요',
    messagesTitle: '함께 기도한 사람들의 한마디',
    messagesHint: "'기도했어요'를 누른 사람 누구나 남길 수 있어요",
    noMessages: '아직 한마디가 없어요.',
    messagePlaceholder: '한마디 남기기 (선택)',
    messageSend: '남기기',
    messageEdit: '한마디 수정',
    messageDelete: '한마디 지우기',
    prayFirst: '기도했어요를 누르면 한마디를 남길 수 있어요.',
    addUpdate: '근황 덧붙이기',
    updatePlaceholder: '그 뒤로 어떻게 되었는지 나눠주세요',
    markAnswered: '🙌 응답됨으로 표시',
    unmarkAnswered: '응답됨 취소',
    edit: '수정',
    delete: '삭제',
    deleteConfirmTitle: '이 기도제목을 삭제할까요?',
    deleteConfirmBody: '근황과 한마디도 함께 사라지고 되돌릴 수 없어요.',
    deleteUpdateConfirm: '이 근황을 삭제할까요?',
    notFound: '기도제목을 찾을 수 없어요. 삭제되었을 수 있어요.',
    // 내 기도
    mineTitle: '내 기도',
    mySegment: '내가 올린',
    prayedSegment: '내가 기도한',
    myEmpty: '아직 올린 기도제목이 없어요.',
    prayedEmpty: '아직 기도한 기도제목이 없어요.\n기도 탭에서 함께 기도해보세요.',
    newPrayers: (n: number) => `새 기도 +${n}`,
    newUpdate: '새 근황',
    newActivity: (n: number) => `내 기도제목에 ${n}명이 새로 기도해줬어요 🙏`,
    // 나
    meTitle: '나',
    nickname: '닉네임',
    nicknameHint: '기도제목과 한마디에 이 이름이 보여요. 비워두면 "누군가"로 보여요.',
    nicknamePlaceholder: '예: 은혜',
    saved: '저장했어요',
    anonymousAccount: '지금은 가입 없이 쓰고 있어요. 나중에 애플·구글 로그인을 연결하면 기록이 그대로 이어져요.',
    // 오류·상태
    loadError: '불러오지 못했어요.',
    postError: '저장하지 못했어요. 다시 시도해주세요.',
    notConfigured: 'Supabase 연결 정보(.env)가 아직 없어요.',
    signingIn: '준비 중…',
    retry: '다시 시도',
  },
  en: {
    appName: 'PrayWith',
    tagline: 'Pray together',
    tabFeed: 'Prayers',
    tabMine: 'My prayers',
    tabMe: 'Me',
    write: 'New prayer request',
    editTitle: 'Edit prayer request',
    placeholder: 'Share a prayer request',
    post: 'Post',
    posting: 'Posting…',
    save: 'Save',
    saving: 'Saving…',
    cancel: 'Cancel',
    anonymous: 'Hide my name',
    visibilityPublic: '🌏 Public · anyone can see it and pray with you',
    pray: "I'll pray",
    prayed: 'Prayed',
    prayerCount: (n: number) => (n === 1 ? '1 person prayed' : `${n} people prayed`),
    messageCount: (n: number) => (n === 1 ? '1 note' : `${n} notes`),
    updateCount: (n: number) => (n === 1 ? '1 update' : `${n} updates`),
    answered: 'Answered',
    answeredOn: (d: string) => `Answered ${d}`,
    edited: 'edited',
    empty: 'No prayer requests yet.\nBe the first to share one.',
    someone: 'Someone',
    me: 'Me',
    detail: 'Prayer request',
    updatesTitle: "Author's updates",
    updatesTag: 'Author only',
    updatesHint: 'The person who shared this adds news here',
    messagesTitle: 'Notes from people who prayed',
    messagesHint: 'Anyone who tapped "I\'ll pray" can leave a note',
    noMessages: 'No notes yet.',
    messagePlaceholder: 'Leave a short note (optional)',
    messageSend: 'Send',
    messageEdit: 'Edit note',
    messageDelete: 'Remove note',
    prayFirst: 'Tap "I\'ll pray" to leave a note.',
    addUpdate: 'Add an update',
    updatePlaceholder: 'Share how things have gone since',
    markAnswered: '🙌 Mark as answered',
    unmarkAnswered: 'Undo answered',
    edit: 'Edit',
    delete: 'Delete',
    deleteConfirmTitle: 'Delete this prayer request?',
    deleteConfirmBody: "Its updates and notes will be removed too. This can't be undone.",
    deleteUpdateConfirm: 'Delete this update?',
    notFound: "Couldn't find this prayer request. It may have been deleted.",
    mineTitle: 'My prayers',
    mySegment: 'I shared',
    prayedSegment: 'I prayed for',
    myEmpty: "You haven't shared a prayer request yet.",
    prayedEmpty: "You haven't prayed for anyone yet.\nVisit the Prayers tab to pray together.",
    newPrayers: (n: number) => `+${n} new`,
    newUpdate: 'New update',
    newActivity: (n: number) =>
      n === 1 ? '1 new person prayed for you 🙏' : `${n} new people prayed for you 🙏`,
    meTitle: 'Me',
    nickname: 'Nickname',
    nicknameHint: 'Shown on your prayer requests and notes. Leave empty to appear as "Someone".',
    nicknamePlaceholder: 'e.g. Grace',
    saved: 'Saved',
    anonymousAccount:
      "You're using PrayWith without an account. Later you can link Apple or Google sign-in and keep everything.",
    loadError: "Couldn't load.",
    postError: "Couldn't save. Please try again.",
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

export const t: (typeof strings)[Lang] = strings[lang];

const dateFormatter = new Intl.DateTimeFormat(deviceLanguageTag, {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

const dayFormatter = new Intl.DateTimeFormat(deviceLanguageTag, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
});

export function formatDate(iso: string) {
  return dateFormatter.format(new Date(iso));
}

export function formatDay(iso: string) {
  return dayFormatter.format(new Date(iso));
}
