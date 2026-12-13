import { signal } from '@preact/signals';
import type { L } from './data/region';

// Профиль живёт только на этом телефоне (localStorage). На сервер уходит лишь то,
// что человек сам отправит в заявке: имя, возрастная группа, комментарий.

export type Role = 'school' | 'college' | 'graduate' | 'adult' | 'parent' | 'employer';
export type AgeBand = 'u12' | '12-13' | '14-15' | '16-17' | '18-21' | '22-29' | '30+';
export type Plan = 'stay' | 'unsure' | 'leave' | 'back';
export type Goal = 'understand' | 'hobby' | 'study' | 'internship' | 'job' | 'side' | 'business' | 'change';
export type Range = 'near' | 'city' | 'region' | 'any';
export type Experience = 'none' | 'clubs' | 'side' | 'year' | 'years3';
export type Interest =
  | 'agro' | 'animals' | 'it' | 'tech' | 'industry' | 'energy' | 'build' | 'health'
  | 'edu' | 'media' | 'business' | 'tourism' | 'service' | 'science' | 'social' | 'sport' | 'art';

export type Profile = {
  role: Role;
  age: AgeBand;
  place: string;          // id из PLACES
  placeOther: string;     // своё село/город, если нет в списке
  plan: Plan;
  goals: Goal[];
  interests: Interest[];
  interestsOther: string; // своими словами
  experience: Experience;
  skills: string;         // свободный текст: что умею
  hobbies: string;        // свободный текст
  hours: number;          // часов в неделю на пробы
  range: Range;           // как далеко готов ездить
  geo: { lat: number; lon: number } | null; // точка по геолокации: только в этом телефоне, на сервер не уходит
  name: string;           // только имя, для шаблона сообщения; можно оставить пустым
  done: boolean;
};

export const EMPTY: Profile = {
  role: 'school', age: '14-15', place: 'pavlodar', placeOther: '', plan: 'unsure', goals: [],
  interests: [], interestsOther: '', experience: 'none', skills: '', hobbies: '', hours: 4, range: 'city', geo: null, name: '', done: false,
};

export const ROLES: { id: Role; name: L; hint: L }[] = [
  { id: 'school', name: { ru: 'Школьник', kk: 'Оқушы' }, hint: { ru: '5–11 класс', kk: '5–11 сынып' } },
  { id: 'college', name: { ru: 'Студент колледжа или вуза', kk: 'Колледж не ЖОО студенті' }, hint: { ru: 'учусь сейчас', kk: 'қазір оқимын' } },
  { id: 'graduate', name: { ru: 'Выпускник', kk: 'Түлек' }, hint: { ru: 'закончил учёбу, ищу первое дело', kk: 'оқуды бітірдім, алғашқы жұмысты іздеймін' } },
  { id: 'adult', name: { ru: 'Взрослый, живу в регионе', kk: 'Ересек, өңірде тұрамын' }, hint: { ru: 'работаю, остался с родителями или ищу новое', kk: 'жұмыс істеймін, ата-анаммен қалдым не жаңа іс іздеймін' } },
  { id: 'parent', name: { ru: 'Родитель', kk: 'Ата-ана' }, hint: { ru: 'подбираю для ребёнка', kk: 'балама іздеймін' } },
  { id: 'employer', name: { ru: 'Организация или работодатель', kk: 'Ұйым не жұмыс беруші' }, hint: { ru: 'хочу принимать молодёжь', kk: 'жастарды қабылдағым келеді' } },
];

export const AGES: { id: AgeBand; name: L; min: number }[] = [
  { id: 'u12', name: { ru: 'до 12 лет', kk: '12 жасқа дейін' }, min: 10 },
  { id: '12-13', name: { ru: '12–13 лет', kk: '12–13 жас' }, min: 12 },
  { id: '14-15', name: { ru: '14–15 лет', kk: '14–15 жас' }, min: 14 },
  { id: '16-17', name: { ru: '16–17 лет', kk: '16–17 жас' }, min: 16 },
  { id: '18-21', name: { ru: '18–21 год', kk: '18–21 жас' }, min: 18 },
  { id: '22-29', name: { ru: '22–29 лет', kk: '22–29 жас' }, min: 22 },
  { id: '30+', name: { ru: '30 лет и старше', kk: '30 жас және одан үлкен' }, min: 30 },
];
export const ageMin = (a: AgeBand) => AGES.find((x) => x.id === a)?.min ?? 14;
export const isMinor = (a: AgeBand) => ageMin(a) < 18;

export const PLANS: { id: Plan; name: L; short: L }[] = [
  { id: 'stay', name: { ru: 'Здесь, в своём городе или селе', kk: 'Осында, өз қаламда не ауылымда' }, short: { ru: 'хочу остаться', kk: 'қалғым келеді' } },
  { id: 'unsure', name: { ru: 'Пока не знаю, и это нормально', kk: 'Әзірге білмеймін, бұл қалыпты' }, short: { ru: 'пока не решил(а)', kk: 'әлі шешпедім' } },
  { id: 'leave', name: { ru: 'Учусь или работаю в другом городе', kk: 'Басқа қалада оқимын не жұмыс істеймін' }, short: { ru: 'думаю об отъезде', kk: 'кетуді ойлаймын' } },
  { id: 'back', name: { ru: 'Уже уехал(а), хочу ближе к дому', kk: 'Кетіп қалдым, үйге жақын болғым келеді' }, short: { ru: 'думаю вернуться', kk: 'қайтуды ойлаймын' } },
];

export const RANGES: { id: Range; name: L; hint: L }[] = [
  { id: 'near', name: { ru: 'Только рядом с домом', kk: 'Тек үйдің жанында' }, hint: { ru: 'пешком или 15–20 минут', kk: 'жаяу не 15–20 минут' } },
  { id: 'city', name: { ru: 'По своему городу', kk: 'Өз қаламның ішінде' }, hint: { ru: 'на автобусе до часа', kk: 'автобуспен бір сағатқа дейін' } },
  { id: 'region', name: { ru: 'По всей области', kk: 'Бүкіл облыс бойынша' }, hint: { ru: 'могу съездить в Экибастуз или Баянаул', kk: 'Екібастұзға не Баянауылға бара аламын' } },
  { id: 'any', name: { ru: 'Куда угодно', kk: 'Кез келген жерге' }, hint: { ru: 'расстояние не важно', kk: 'қашықтық маңызды емес' } },
];

export const HOURS: { v: number; name: L }[] = [
  { v: 2, name: { ru: '1–2 часа', kk: '1–2 сағат' } },
  { v: 4, name: { ru: '3–5 часов', kk: '3–5 сағат' } },
  { v: 8, name: { ru: '6–10 часов', kk: '6–10 сағат' } },
  { v: 15, name: { ru: 'больше 10', kk: '10-нан көп' } },
];

export const GOALS: { id: Goal; name: L }[] = [
  { id: 'understand', name: { ru: 'Понять, какая профессия моя', kk: 'Қай мамандық менікі екенін түсіну' } },
  { id: 'hobby', name: { ru: 'Кружок или секция после учёбы', kk: 'Оқудан кейін үйірме не секция' } },
  { id: 'study', name: { ru: 'Выбрать, куда поступать', kk: 'Қайда түсетінімді таңдау' } },
  { id: 'internship', name: { ru: 'Стажировка или практика', kk: 'Тағылымдама не практика' } },
  { id: 'job', name: { ru: 'Первая постоянная работа', kk: 'Алғашқы тұрақты жұмыс' } },
  { id: 'side', name: { ru: 'Подработка на лето или выходные', kk: 'Жазғы не демалыс күнгі қосымша жұмыс' } },
  { id: 'business', name: { ru: 'Своё дело или ферма', kk: 'Өз ісім не шаруашылық' } },
  { id: 'change', name: { ru: 'Сменить профессию', kk: 'Мамандықты ауыстыру' } },
];

export const INTERESTS: { id: Interest; name: L; icon: string }[] = [
  { id: 'agro', name: { ru: 'Поле, бахча, агро', kk: 'Егіншілік, бақша' }, icon: '🌾' },
  { id: 'animals', name: { ru: 'Животные, ветеринария', kk: 'Мал, ветеринария' }, icon: '🐄' },
  { id: 'it', name: { ru: 'IT и ИИ', kk: 'IT және ЖИ' }, icon: '💻' },
  { id: 'tech', name: { ru: 'Техника, механика', kk: 'Техника, механика' }, icon: '🔧' },
  { id: 'industry', name: { ru: 'Заводы: металл, химия', kk: 'Зауыттар: металл, химия' }, icon: '🏭' },
  { id: 'energy', name: { ru: 'Энергетика, уголь', kk: 'Энергетика, көмір' }, icon: '⚡' },
  { id: 'build', name: { ru: 'Стройка', kk: 'Құрылыс' }, icon: '🏗️' },
  { id: 'health', name: { ru: 'Медицина', kk: 'Медицина' }, icon: '🩺' },
  { id: 'edu', name: { ru: 'Дети, обучение', kk: 'Балалар, оқыту' }, icon: '📚' },
  { id: 'media', name: { ru: 'Медиа, видео, дизайн', kk: 'Медиа, бейне, дизайн' }, icon: '🎬' },
  { id: 'business', name: { ru: 'Торговля, бизнес', kk: 'Сауда, бизнес' }, icon: '💼' },
  { id: 'tourism', name: { ru: 'Туризм, природа', kk: 'Туризм, табиғат' }, icon: '⛰️' },
  { id: 'sport', name: { ru: 'Спорт и секции', kk: 'Спорт және секциялар' }, icon: '🥊' },
  { id: 'art', name: { ru: 'Музыка, танцы, рисование', kk: 'Музыка, би, сурет' }, icon: '🎨' },
  { id: 'service', name: { ru: 'Сервис, кафе, еда', kk: 'Қызмет көрсету, тамақ' }, icon: '🍽️' },
  { id: 'science', name: { ru: 'Наука, экология', kk: 'Ғылым, экология' }, icon: '🔬' },
  { id: 'social', name: { ru: 'Волонтёрство, общество', kk: 'Еріктілік, қоғам' }, icon: '🤝' },
];

export const EXPERIENCE: { id: Experience; name: L }[] = [
  { id: 'none', name: { ru: 'Пока нет опыта', kk: 'Әзірге тәжірибе жоқ' } },
  { id: 'clubs', name: { ru: 'Кружки, олимпиады, проекты', kk: 'Үйірмелер, олимпиадалар, жобалар' } },
  { id: 'side', name: { ru: 'Подрабатывал(а) или помогал(а) родным', kk: 'Қосымша жұмыс істедім не туыстарға көмектестім' } },
  { id: 'year', name: { ru: 'Работаю до 3 лет', kk: '3 жылға дейін жұмыс істеймін' } },
  { id: 'years3', name: { ru: 'Работаю больше 3 лет', kk: '3 жылдан артық жұмыс істеймін' } },
];

const load = (): Profile => {
  try {
    const v = JSON.parse(localStorage.getItem('profile') || 'null');
    return v ? { ...EMPTY, ...v } : { ...EMPTY };
  } catch { return { ...EMPTY }; }
};
export const profile = signal<Profile>(typeof localStorage === 'undefined' ? { ...EMPTY } : load());
export function saveProfile(p: Partial<Profile>) {
  profile.value = { ...profile.value, ...p };
  try { localStorage.setItem('profile', JSON.stringify(profile.value)); } catch { /* приватный режим */ }
}
export function clearProfile() {
  profile.value = { ...EMPTY };
  try { localStorage.removeItem('profile'); localStorage.removeItem('saved'); } catch { /* ок */ }
}

// Избранное
const loadSaved = (): string[] => { try { return JSON.parse(localStorage.getItem('saved') || '[]'); } catch { return []; } };
export const saved = signal<string[]>(typeof localStorage === 'undefined' ? [] : loadSaved());
export function toggleSaved(id: string) {
  saved.value = saved.value.includes(id) ? saved.value.filter((x) => x !== id) : [id, ...saved.value];
  try { localStorage.setItem('saved', JSON.stringify(saved.value)); } catch { /* ок */ }
}

// Когда человек последний раз смотрел ленту: всё, что добавлено позже, помечаем «новое»
export const seenAt = signal<string>(typeof localStorage === 'undefined' ? '' : localStorage.getItem('seen_at') || '');
export function markSeen() {
  const now = new Date().toISOString();
  try { localStorage.setItem('seen_at', now); } catch { /* ок */ }
  return now;
}
