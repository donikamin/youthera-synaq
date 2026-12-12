// Свои форматтеры: на многих Android-браузерах нет казахской локали в Intl,
// и даты превращаются в «М12 15», а суммы в «995,297». Время всегда по Шахтинску (UTC+5),
// даже если у телефона другой часовой пояс.

type Lang = 'ru' | 'kk';

const MONTHS: Record<Lang, string[]> = {
  ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
  kk: ['қаңтар', 'ақпан', 'наурыз', 'сәуір', 'мамыр', 'маусым', 'шілде', 'тамыз', 'қыркүйек', 'қазан', 'қараша', 'желтоқсан'],
};
const WEEKDAYS: Record<Lang, string[]> = {
  ru: ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'],
  kk: ['жс', 'дс', 'сс', 'ср', 'бс', 'жм', 'сб'],
};

const SHAKHTINSK_OFFSET_MIN = 5 * 60;

const local = (iso: string) => {
  const d = new Date(iso);
  return new Date(d.getTime() + SHAKHTINSK_OFFSET_MIN * 60000); // читаем через getUTC*
};

const pad = (n: number) => String(n).padStart(2, '0');

export function fmtDay(iso: string, lang: Lang): string {
  const d = local(iso);
  return lang === 'kk'
    ? `${d.getUTCDate()} ${MONTHS.kk[d.getUTCMonth()]}`
    : `${d.getUTCDate()} ${MONTHS.ru[d.getUTCMonth()]}`;
}

export function fmtDateTime(iso: string, lang: Lang): string {
  const d = local(iso);
  return `${WEEKDAYS[lang][d.getUTCDay()]}, ${fmtDay(iso, lang)}, ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

export function fmtNum(n: number): string {
  const s = String(Math.round(Math.abs(n)));
  const g = s.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return (n < 0 ? '−' : '') + g;
}

export const fmtTenge = (n: number) => fmtNum(n) + ' ₸';
