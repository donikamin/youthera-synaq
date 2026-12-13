// Мелочи, которые помогают дойти: календарь и приглашение друга.
// Всё собирается в телефоне, ничего не уходит на сервер.

import type { Opp } from '../data/opps';

const ymd = (iso: string) => iso.slice(0, 10).replace(/-/g, '');
const nextDay = (iso: string) => {
  const d = new Date(iso.slice(0, 10) + 'T00:00:00Z');
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
};
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/[,;]/g, (m) => '\\' + m).replace(/\r?\n/g, '\\n');

/** Событие на весь день (или на период) для календаря телефона. Без даты: null. */
export function icsFor(o: Opp, title: string, where: string, note: string, url: string, now = new Date()): string | null {
  if (!o.date) return null;
  const stamp = now.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  return [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mumkindik//RU', 'CALSCALE:GREGORIAN',
    'BEGIN:VEVENT',
    `UID:${o.id}-${ymd(o.date)}@mumkindik`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${ymd(o.date)}`,
    `DTEND;VALUE=DATE:${ymd(nextDay(o.dateEnd ?? o.date))}`,
    `SUMMARY:${esc(title)}`,
    `LOCATION:${esc(where)}`,
    `DESCRIPTION:${esc(note + '\n' + url)}`,
    `URL:${url}`,
    'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', `DESCRIPTION:${esc(title)}`, 'END:VALARM',
    'END:VEVENT', 'END:VCALENDAR',
  ].join('\r\n');
}

export function downloadIcs(text: string, name: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/calendar;charset=utf-8' }));
  a.download = name + '.ics';
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
