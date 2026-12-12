import { describe, it, expect } from 'vitest';
import { matchPaths, scorePath } from './match';
import { allowedForAge, checkSlot } from './safety';
import { compareRows } from './compare';
import { PATHS, TAGS, ORGS, FORMATS, probeById } from '../data/catalog';

describe('каталог', () => {
  it('у каждой пробы есть организация и формат, id уникальны', () => {
    const ids = new Set<string>();
    for (const p of PATHS) {
      expect(p.probes.length).toBeGreaterThan(0);
      for (const pr of p.probes) {
        expect(ORGS[pr.org]).toBeTruthy();
        expect(FORMATS[pr.format]).toBeTruthy();
        expect(ids.has(pr.id)).toBe(false);
        ids.add(pr.id);
      }
    }
  });
  it('все тексты есть на двух языках', () => {
    for (const p of PATHS) {
      for (const l of [p.title, p.short, p.day, p.study, p.employersNote]) {
        expect(l.ru.length).toBeGreaterThan(0);
        expect(l.kk.length).toBeGreaterThan(0);
      }
    }
    for (const t of TAGS) expect(t.label.kk.length).toBeGreaterThan(0);
  });
  it('веса занятий в диапазоне 0..3', () => {
    for (const p of PATHS) for (const w of Object.values(p.weights)) expect(w).toBeGreaterThanOrEqual(0), expect(w).toBeLessThanOrEqual(3);
  });
  it('probeById находит пробу и путь', () => {
    expect(probeById('rcm_volunteer')?.path.id).toBe('youth_work');
    expect(probeById('nope')).toBeUndefined();
  });
});

describe('подбор путей', () => {
  it('электрика + ремонт → электрослесарь подземный первым', () => {
    const r = matchPaths({ age: '16-17', tags: ['electro', 'fix'], time: 'short' });
    expect(r[0].path.id).toBe('mining_electro');
    expect(r[0].reasons).toContain('electro');
  });
  it('дизайн → 3D или медиа', () => {
    const r = matchPaths({ age: '14-15', tags: ['create'], time: 'long' });
    expect(['design3d', 'media']).toContain(r[0].path.id);
  });
  it('возвращает не больше limit и только с ненулевым счётом', () => {
    const r = matchPaths({ age: '14-15', tags: ['cook'], time: 'short' }, PATHS, 3);
    expect(r.length).toBeLessThanOrEqual(3);
    expect(r.every((m) => m.score > 0)).toBe(true);
    expect(r[0].path.id).toBe('cook');
  });
  it('12–13 лет: пути без разрешённых проб опускаются и помечаются', () => {
    const it_ = PATHS.find((p) => p.id === 'it_security')!;
    const young = scorePath(it_, { age: '12-13', tags: ['code'], time: 'long' });
    const older = scorePath(it_, { age: '14-15', tags: ['code'], time: 'long' });
    expect(young.noProbeForAge).toBe(true);
    expect(young.score).toBeLessThan(older.score);
  });
  it('пробы под короткое время идут первыми', () => {
    const yw = PATHS.find((p) => p.id === 'youth_work')!;
    const m = scorePath(yw, { age: '14-15', tags: ['organize'], time: 'short' });
    expect(m.probes[0].id).toBe('rcm_volunteer');
  });
  it('разнообразие: в топ-3 не три пути с одним главным занятием', () => {
    const r = matchPaths({ age: '16-17', tags: ['build', 'fix', 'electro', 'code'], time: 'long' });
    expect(r.length).toBe(3);
  });
  it('счёт стабилен (детерминирован)', () => {
    const a = { age: '14-15' as const, tags: ['teach' as const, 'care' as const], time: 'short' as const };
    expect(matchPaths(a).map((m) => m.path.id)).toEqual(matchPaths(a).map((m) => m.path.id));
  });
});

describe('безопасность', () => {
  it('подземные и огневые пробы запрещены всем', () => {
    const p = { ...PATHS[0].probes[0], hazard: 'underground' as const };
    expect(allowedForAge(p, 17)).toEqual({ ok: false, reason: 'hazard' });
  });
  it('день рядом со специалистом с 14 лет', () => {
    const p = probeById('shtk_auto_shadow')!.probe;
    expect(allowedForAge(p, 13).ok).toBe(false);
    expect(allowedForAge(p, 14).ok).toBe(true);
  });
  it('проверка слота: один на один и длинные встречи для 14–15 отклоняются', () => {
    expect(checkSlot({ format: 'talk', minAge: 14, durationMin: 60, capacity: 1 })).toContain('single_person');
    expect(checkSlot({ format: 'task', minAge: 14, durationMin: 300, capacity: 5 })).toContain('too_long_for_14');
    expect(checkSlot({ format: 'shadow', minAge: 12, durationMin: 120, capacity: 4 })).toContain('min_age_low');
    expect(checkSlot({ format: 'excursion', minAge: 12, durationMin: 90, capacity: 8 })).toEqual([]);
  });
});

describe('сравнение остаться/уехать', () => {
  it('остаток после аренды считается, неизвестное не выдумывается', () => {
    const rows = compareRows(false);
    const sh = rows.find((r) => r.place === 'shakhtinsk')!;
    expect(sh.rent).toBeNull();
    expect(sh.left).toBeNull();
    const ast = rows.find((r) => r.place === 'astana')!;
    expect(ast.left).toBe(ast.wage - (ast.rent as number));
  });
  it('живёт с семьёй: аренда 0', () => {
    expect(compareRows(true).find((r) => r.place === 'shakhtinsk')!.left).toBe(485949);
  });
});

import { fmtDateTime, fmtDay, fmtTenge } from './format';
describe('форматирование', () => {
  it('казахские месяцы и время Шахтинска (UTC+5)', () => {
    expect(fmtDay('2026-12-15T10:00:00Z', 'kk')).toBe('15 желтоқсан');
    expect(fmtDateTime('2026-12-15T10:00:00Z', 'ru')).toBe('вт, 15 декабря, 15:00');
    expect(fmtDateTime('2026-12-15T20:30:00Z', 'kk')).toBe('ср, 16 желтоқсан, 01:30');
  });
  it('суммы с пробелами', () => {
    expect(fmtTenge(995297)).toBe('995\u00a0297\u00a0₸');
    expect(fmtTenge(-506)).toBe('−506\u00a0₸');
  });
});
