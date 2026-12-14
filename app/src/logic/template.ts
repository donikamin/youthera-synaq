// Шаблон сообщения организации. Собирается из профиля, человек правит его перед отправкой.
// Пишем вежливо и коротко: имя, возраст, кто ты, откуда, что увидел и один конкретный вопрос.

import type { Opp, OppType } from '../data/opps';
import { AGES, EXPERIENCE, INTERESTS, ROLES, isMinor, type Profile } from '../profile';
import { placeById } from '../data/region';
import { low } from '../i18n';

type Lang = 'ru' | 'kk';

const QUESTION: Record<OppType, { ru: string; kk: string }> = {
  excursion: { ru: 'Можно ли прийти на экскурсию и в какие дни вы принимаете?', kk: 'Экскурсияға келуге бола ма және қай күндері қабылдайсыздар?' },
  trial: { ru: 'Можно ли попробовать эту профессию на один день?', kk: 'Бұл мамандықты бір күн сынап көруге бола ма?' },
  internship: { ru: 'Какие сейчас есть места на стажировку и что для этого нужно?', kk: 'Қазір тағылымдамаға қандай орындар бар және не қажет?' },
  course: { ru: 'Когда ближайший набор и как записаться?', kk: 'Жақын қабылдау қашан және қалай жазылуға болады?' },
  event: { ru: 'Когда будет ближайшая встреча и нужна ли регистрация?', kk: 'Жақын кездесу қашан және тіркелу керек пе?' },
  tour: { ru: 'Какие маршруты подойдут новичку и сколько это стоит?', kk: 'Жаңадан бастаушыға қандай маршрут лайық және бағасы қанша?' },
  volunteer: { ru: 'Нужны ли вам волонтёры и чем я могу помочь?', kk: 'Сіздерге еріктілер керек пе және немен көмектесе аламын?' },
  job: { ru: 'Какая оплата, график и нужен ли опыт?', kk: 'Төлемі, кестесі қандай және тәжірибе керек пе?' },
  admission: { ru: 'Когда день открытых дверей и какие документы нужны для поступления?', kk: 'Ашық есік күні қашан және түсуге қандай құжаттар керек?' },
};

export function buildMessage(o: Opp, p: Profile, lang: Lang): string {
  const age = AGES.find((a) => a.id === p.age)?.name[lang] ?? '';
  const role = ROLES.find((r) => r.id === p.role)?.name[lang] ?? '';
  const roleLow = low(role);
  const place = p.placeOther.trim() || placeById(p.place)?.name[lang] || '';
  const interests = INTERESTS.filter((i) => p.interests.includes(i.id)).slice(0, 3).map((i) => low(i.name[lang]));
  const exp = p.experience !== 'none' ? EXPERIENCE.find((e) => e.id === p.experience)?.name[lang] : '';
  const name = p.name.trim();
  const parent = p.role === 'parent';
  const lines: string[] = [];

  if (lang === 'ru') {
    lines.push('Здравствуйте!');
    if (parent) lines.push(`Я родитель${name ? `, меня зовут ${name}` : ''}. Моему ребёнку ${age}, мы из: ${place}.`);
    else lines.push(`${name ? `Меня зовут ${name}, ` : ''}мне ${age}, я ${roleLow}, ${place}.`);
    lines.push(`Увидел(а) в приложении «Мүмкіндік»: «${o.title.ru}».`);
    lines.push(QUESTION[o.type].ru);
    if (interests.length) lines.push(`Мне интересно: ${interests.join(', ')}.`);
    if (exp) lines.push(`Опыт: ${low(exp)}.`);
    if (!parent && isMinor(p.age)) lines.push('Приду с согласия родителей.');
    lines.push('Спасибо!');
  } else {
    lines.push('Сәлеметсіз бе!');
    if (parent) lines.push(`Мен ата-анамын${name ? `, атым ${name}` : ''}. Балам ${age}, біз ${place} жақтанбыз.`);
    else lines.push(`${name ? `Менің атым ${name}, ` : ''}жасым ${age}, мен ${roleLow}, ${place}.`);
    lines.push(`«Мүмкіндік» қосымшасынан көрдім: «${o.title.kk}».`);
    lines.push(QUESTION[o.type].kk);
    if (interests.length) lines.push(`Маған қызық: ${interests.join(', ')}.`);
    if (exp) lines.push(`Тәжірибем: ${low(exp)}.`);
    if (!parent && isMinor(p.age)) lines.push('Ата-анамның келісімімен келемін.');
    lines.push('Рақмет!');
  }
  return lines.join('\n');
}

// Страница аккаунта, а не ig.me/m/…: ig.me без приложения Instagram ведёт на пустую страницу.
// Профиль открывается в приложении на любом телефоне, там кнопка «Сообщение»; текст уже скопирован.
export const igDirect = (handle: string) => `https://www.instagram.com/${encodeURIComponent(handle)}/`;
export const waTo = (tel: string, text: string) => `https://wa.me/${tel.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`;
export const waShare = (text: string) => `https://wa.me/?text=${encodeURIComponent(text)}`;
export const tgShare = (text: string, url: string) => `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`;
export const mailto = (email: string, subject: string, body: string) =>
  `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

// Карта и панорама Яндекса без ключа API: обычный виджет в iframe
export const yandexMap = (lat: number, lon: number, z = 16) =>
  `https://yandex.ru/map-widget/v1/?ll=${lon}%2C${lat}&z=${z}&pt=${lon}%2C${lat}%2Cpm2gnm`;
export const yandexPanorama = (lat: number, lon: number) =>
  `https://yandex.ru/map-widget/v1/?ll=${lon}%2C${lat}&z=17&l=stv%2Csta&panorama%5Bpoint%5D=${lon}%2C${lat}&panorama%5Bdirection%5D=0%2C0`;
export const twoGisRoute = (lat: number, lon: number) => `https://2gis.kz/geo/${lon}%2C${lat}`;
