/**
 * Every user-facing string in the app. Components must not contain hard-coded UI text.
 * Hebrew copy uses plural/neutral forms to avoid gendered imperatives.
 *
 * User-supplied text (nicknames, beer names) interpolated into a sentence is wrapped with
 * `iso()` — Unicode FIRST STRONG ISOLATE … POP DIRECTIONAL ISOLATE, the plain-text
 * equivalent of <bdi> — so English names and numbers don't scramble the RTL sentence.
 */
import type { ApiErrorCode } from '../api/types';

export const iso = (s: string | number) => `⁨${s}⁩`;

/** Scores and averages are always shown with a dot, LTR digits. */
const fmt1 = (n: number) => n.toFixed(1);
const fmt2 = (n: number) => n.toFixed(2);

export const he = {
  app: {
    title: 'טעימה עיוורת',
    logo: '🍺',
    tagline: 'דירוג בירות עיוור עם חברים',
  },

  common: {
    loading: 'טוען…',
    retry: 'לנסות שוב',
    cancel: 'ביטול',
    close: 'סגירה',
    save: 'שמירה',
    back: 'חזרה',
    copy: 'העתקה',
    copied: 'הועתק!',
    share: 'שיתוף',
    home: 'למסך הבית',
    offline: 'אין חיבור לשרת, מנסים שוב…',
    slowServer: 'השרת מתעורר משינה — זה יכול לקחת עד דקה.',
  },

  home: {
    create: 'יצירת משחק חדש',
    joinTitle: 'הצטרפות למשחק',
    codeLabel: 'קוד משחק',
    codeHelper: '5 תווים — מופיע אצל המארח',
    join: 'הצטרפות',
    recentTitle: 'המשחקים שלי במכשיר הזה',
    continue: 'המשך',
    roles: { host: 'מארח/ת', player: 'משתתף/ת', pourer: 'מוזג/ת' },
    howItWorks: [
      'המארח מכניס את הבירות ומוזג לפי מספרים.',
      'כל אחד מדרג מהטלפון שלו כל בירה בין 0 ל־5.',
      'בסוף נחשפים השמות והממוצעים — מהטובה לגרועה.',
    ],
  },

  create: {
    title: 'משחק חדש',
    nicknameLabel: 'הכינוי שלך',
    modeLabel: 'איך מארחים?',
    modeKnows: 'המארח יודע מה הבירות',
    modeKnowsHelp: 'יוצג לך דף מזיגה: איזו בירה מוזגים לכל מספר.',
    modeBlind: 'מארח עיוור',
    modeBlindHelp:
      'מקלידים את שמות הבירות, אבל לא רואים איזה מספר שייך לאיזו בירה. המספרים יוגרלו בהתחלה, ודף המזיגה יישלח בקישור נפרד לעוזר שלא משחק.',
    hostRates: 'גם אני מדרג/ת',
    hostRatesHelp: 'הדירוגים שלך ייספרו, ובתוצאות יופיע לידך תג "לא עיוור".',
    blindHostRates: 'במצב עיוור המארח מדרג כמו כולם.',
    submit: 'יצירת המשחק',
  },

  join: {
    title: 'הצטרפות למשחק',
    gameCode: (code: string) => `משחק ${iso(code)}`,
    nicknameLabel: 'כינוי',
    nicknameHelp: 'השם שיופיע לשאר המשתתפים',
    submit: 'הצטרפות',
    started: 'המשחק כבר התחיל, אי אפשר להצטרף. אם הייתם בו, בקשו מהמארח "קישור חזרה".',
    notFound: 'לא מצאנו משחק עם הקוד הזה.',
    alreadyIn: (nickname: string) => `במכשיר הזה כבר נכנסתם למשחק בתור ${iso(nickname)}.`,
    continueAs: 'להמשיך למשחק',
  },

  notInGame: {
    title: 'המכשיר הזה לא מחובר למשחק',
    lobbyBody: 'המשחק עוד לא התחיל — אפשר להצטרף.',
    startedBody: 'המשחק כבר התחיל. אם הייתם בו ממכשיר אחר או שהדפדפן נוקה, בקשו מהמארח "קישור חזרה".',
    revealedBody: 'המשחק הסתיים.',
    join: 'להצטרפות',
  },

  rejoin: {
    working: 'מחברים אתכם מחדש…',
    invalid: 'הקישור לא תקין, או שכבר נוצר במקומו קישור חדש.',
  },

  hostLobby: {
    codeTitle: 'קוד המשחק',
    joinLinkTitle: 'קישור הצטרפות',
    copyJoinLink: 'העתקת הקישור',
    localhostWarning: `הקישור מתחיל ב־${iso('localhost')} ולכן יעבוד רק במחשב הזה. כדי שטלפונים יוכלו להצטרף, פתחו את האתר בכתובת ה־${iso('Network')} שמופיעה בטרמינל, למשל ${iso('http://192.168.x.x:5173')}.`,
    showQr: 'הצגת QR',
    hideQr: 'הסתרת QR',
    qrAlt: 'קוד QR להצטרפות',
    settingsTitle: 'הגדרות',
    beersTitle: (n: number) => `בירות (${n}/30)`,
    addBeerLabel: 'שם בירה',
    add: 'הוספה',
    shuffle: 'ערבוב המספרים',
    shuffled: 'המספרים עורבבו',
    edit: 'עריכה',
    editTitle: 'עריכת שם הבירה',
    remove: 'מחיקה',
    noBeers: 'עוד אין בירות. הוסיפו לפחות 2.',
    blindNote: 'המספרים יוגרלו ברגע ההתחלה — גם המארח לא יידע איזה מספר שייך לאיזו בירה.',
    pourerTitle: 'קישור למוזג',
    pourerHelp:
      'שלחו את הקישור לעוזר שלא משתתף בטעימה. רק שם רואים איזו בירה למזוג לכל מספר. לא לפתוח אותו בעצמכם!',
    sharePourer: 'שיתוף קישור המוזג',
    sharePourerText: 'דף המזיגה לטעימה העיוורת (רק למוזג!)',
    playersTitle: (n: number) => `משתתפים (${n})`,
    noPlayers: 'עוד אף אחד לא הצטרף. שתפו את הקישור!',
    hostTag: 'מארח',
    notGradingTag: 'לא מדרג',
    start: 'התחלת הטעימה',
    startConfirmTitle: 'להתחיל את הטעימה?',
    startConfirmBody: 'אחרי ההתחלה אי אפשר לשנות את רשימת הבירות, ומשתתפים חדשים לא יוכלו להצטרף.',
    startConfirm: 'יאללה, מתחילים',
    needBeers: 'צריך לפחות 2 בירות כדי להתחיל.',
    needParticipants: 'צריך לפחות משתתף אחד שמדרג.',
  },

  playerLobby: {
    waiting: 'מחכים שהמארח יתחיל…',
    youAre: (nickname: string) => `נכנסת בתור ${iso(nickname)}`,
    beerCount: (n: number) => (n === 1 ? 'בירה אחת בטעימה' : `${n} בירות בטעימה`),
  },

  tasting: {
    title: 'הדירוגים שלי',
    progress: (graded: number, total: number) => `דורגו ${graded} מתוך ${total}`,
    beer: (n: number) => `בירה #${n}`,
    notGraded: 'טרם דורג',
    done: 'סיימתי',
    doneHint: 'דרגו את כל הבירות כדי לסיים.',
    doneConfirmTitle: 'לסיים?',
    doneConfirmBody: 'אחרי האישור לא תהיה אפשרות לשנות את הדירוגים.',
    doneConfirm: 'כן, סיימתי',
  },

  grade: {
    title: (n: number) => `בירה #${n}`,
    of: (total: number) => `מתוך ${total}`,
    prev: 'הקודמת',
    next: 'הבאה',
    toList: 'כל הבירות',
    sliderLabel: 'ציון',
    minus: '−0.1',
    plus: '+0.1',
    minusLabel: 'הורדה ב־0.1',
    plusLabel: 'העלאה ב־0.1',
    notGraded: 'טרם דורג',
    ungradedHint: 'גררו את הסליידר או לחצו על הכפתורים כדי לדרג.',
    setDefault: (v: number) => `לדרג ${fmt1(v)}`,
    saving: 'שומרים…',
    saved: 'נשמר',
    saveFailed: 'השמירה נכשלה — מנסים שוב',
    locked: 'סיימת — הדירוגים נעולים.',
    format: fmt1,
  },

  waiting: {
    title: 'סיימת!',
    body: 'מחכים לשאר המשתתפים. התוצאות ייחשפו כשכולם יסיימו.',
    stillGrading: 'עדיין מדרגים:',
  },

  hostTasting: {
    tabManage: 'ניהול',
    tabMine: 'הדירוג שלי',
    statusTitle: (done: number, total: number) => `סיימו ${done} מתוך ${total}`,
    doneTag: 'סיים',
    gradingTag: 'מדרג…',
    rejoin: 'קישור חזרה',
    rejoinConfirmTitle: (nickname: string) => `ליצור קישור חזרה עבור ${iso(nickname)}?`,
    rejoinConfirmBody: 'הקישור הקודם יפסיק לעבוד במכשיר הישן. הדירוגים שכבר נשמרו לא יימחקו.',
    rejoinConfirm: 'יצירת קישור',
    rejoinLinkTitle: (nickname: string) => `קישור חזרה עבור ${iso(nickname)}`,
    rejoinLinkHelp: 'שלחו את הקישור רק למשתתף הזה — מי שפותח אותו נכנס בשמו.',
    rejoinShareText: 'קישור החזרה שלך לטעימה העיוורת',
    pourSheetTitle: 'דף מזיגה',
    revealNow: 'חשיפת התוצאות עכשיו',
    revealConfirmTitle: 'לחשוף עכשיו?',
    revealConfirmBody: 'הטעימה תיגמר לכולם. ייספרו רק הדירוגים שנשמרו עד הרגע הזה.',
    revealConfirm: 'חשיפה',
  },

  pour: {
    title: 'דף מזיגה',
    note: 'הדף הזה מיועד רק למוזג. לא להראות למשתתפים!',
    notStarted: 'המשחק עוד לא התחיל. המספרים יוגרלו כשהמארח יתחיל — הדף יתעדכן לבד.',
    invalid: 'קישור המוזג לא תקין או שהוחלף.',
    revealed: 'התוצאות נחשפו — אפשר להפסיק למזוג 🙂',
  },

  results: {
    title: 'התוצאות',
    ratings: (n: number) => (n === 0 ? 'אין דירוגים' : n === 1 ? 'דירוג אחד' : `${n} דירוגים`),
    noAverage: '—',
    average: fmt2,
    score: fmt1,
    medals: ['🥇', '🥈', '🥉'] as const,
    rank: (r: number) => `${r}`,
    tapHint: 'הקישו על בירה כדי לראות מי נתן מה.',
    notBlind: 'לא עיוור',
    mostGenerous: (nickname: string, avg: number) => `הכי נדיב/ה: ${iso(nickname)} (ממוצע ${fmt2(avg)})`,
    harshest: (nickname: string, avg: number) => `הכי קשוח/ה: ${iso(nickname)} (ממוצע ${fmt2(avg)})`,
    beerNumber: (n: number) => `#${n}`,
  },

  errors: {
    NETWORK: 'אין חיבור לשרת. בדקו את האינטרנט ונסו שוב.',
    VALIDATION: 'הערך שהוזן לא תקין.',
    BAD_REQUEST: 'הבקשה לא תקינה.',
    UNAUTHORIZED: 'המכשיר הזה כבר לא מחובר למשחק.',
    FORBIDDEN: 'אין הרשאה לפעולה הזו.',
    NOT_FOUND: 'לא נמצא.',
    GAME_NOT_FOUND: 'לא מצאנו משחק עם הקוד הזה.',
    BEER_NOT_FOUND: 'הבירה לא נמצאה.',
    PLAYER_NOT_FOUND: 'המשתתף לא נמצא.',
    NOT_LOBBY: 'המשחק כבר התחיל.',
    NOT_TASTING: 'הטעימה לא פעילה כרגע.',
    NOT_REVEALED: 'התוצאות עוד לא נחשפו.',
    GAME_STARTED: 'המשחק כבר התחיל, אי אפשר להצטרף.',
    NICKNAME_TAKEN: 'הכינוי הזה כבר תפוס במשחק. נסו כינוי אחר.',
    TOO_MANY_PLAYERS: 'המשחק מלא.',
    DUPLICATE_BEER: 'בירה בשם הזה כבר ברשימה.',
    TOO_MANY_BEERS: 'אפשר עד 30 בירות.',
    NOT_ENOUGH_BEERS: 'צריך לפחות 2 בירות.',
    NO_PARTICIPANTS: 'צריך לפחות משתתף אחד שמדרג.',
    NOT_PARTICIPANT: 'אינך מדרג/ת במשחק הזה.',
    ALREADY_DONE: 'כבר סיימת — הדירוגים נעולים.',
    NOT_ALL_GRADED: 'צריך לדרג את כל הבירות לפני שמסיימים.',
    WRONG_MODE: 'הפעולה לא זמינה במצב הזה.',
    INTERNAL: 'משהו השתבש בשרת. נסו שוב.',
    UNKNOWN: 'משהו השתבש. נסו שוב.',
  } satisfies Record<ApiErrorCode | 'NETWORK' | 'UNKNOWN', string>,
};

export type Strings = typeof he;
