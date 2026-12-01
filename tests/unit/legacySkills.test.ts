import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { isCode } from '@/lib/ladder';
import {
  CLOSEST_CODE_SKILLS, LEGACY_SKILL_CODES, isLegacySkill, legacyCode, mergeLegacyTrack, mappingTableMarkdown, trackMappingSql, trackReviewMarkdown, type LegacyTrackRow,
} from '@/lib/legacySkills';

describe('legacyCode', () => {
  it('maps old skill keys to ladder codes per grade', () => {
    expect(legacyCode('be', 1)).toBe('2.2');
    expect(legacyCode('articles', 1)).toBe('1.8');
    expect(legacyCode('articles', 3)).toBe('5.3');
    expect(legacyCode('plurals', 1)).toBe('3.1');
    expect(legacyCode('plurals', 2)).toBe('3.2');
    expect(legacyCode('past-tense', 4)).toBe('4.2');
  });
  it('splits prepositions by grade and keeps place words on 3.6', () => {
    expect(legacyCode('prepositions', 2)).toBe('3.6');
    expect(legacyCode('prepositions', 3)).toBe('6.3');
    expect(legacyCode('place-words', 4)).toBe('3.6');
  });
  it('gives null for unknown keys, and never reads the prototype', () => {
    expect(legacyCode('nope', 1)).toBeNull();
    expect(legacyCode('__proto__', 1)).toBeNull();
    expect(legacyCode('toString', 1)).toBeNull();
  });
  it('maps every old skill for every grade to a real code', () => {
    expect(Object.keys(LEGACY_SKILL_CODES)).toHaveLength(25);
    for (const [k, byGrade] of Object.entries(LEGACY_SKILL_CODES)) {
      for (const g of [1, 2, 3, 4] as const) expect(isCode(byGrade[g]), `${k} G${g}`).toBe(true);
    }
  });
  it('flags the two skills that only have a closest code', () => {
    expect([...CLOSEST_CODE_SKILLS].sort()).toEqual(['comma-splice', 'fragments']);
    expect(legacyCode('comma-splice', 1)).toBe('8.5');
    expect(legacyCode('fragments', 4)).toBe('8.4');
  });
});

describe('isLegacySkill', () => {
  it('knows the old keys still used by content files', () => {
    for (const k of ['be', 'ing', 'sentence-ends', 'articles', 'plurals', 'past-tense', 'third-person-s', 'prepositions', 'capitals-names', 'was-were']) {
      expect(isLegacySkill(k), k).toBe(true);
    }
    expect(isLegacySkill('nope')).toBe(false);
    expect(isLegacySkill('3.1')).toBe(false);
    expect(isLegacySkill(undefined)).toBe(false);
    expect(isLegacySkill('__proto__')).toBe(false);
  });
});

const row = (over: Partial<LegacyTrackRow>): LegacyTrackRow => ({
  studentId: 's1', studentName: 'Kid', grade: 1, skill: 'be', source: 'pretest', state: 'active',
  spacing: 3, lessonsSince: 0, removedByTeacher: false, addedAt: '2026-11-20T00:00:00.000Z', ...over,
});

describe('mergeLegacyTrack', () => {
  it('rewrites each old row to its code for the kid’s grade', () => {
    const r = mergeLegacyTrack([row({ skill: 'plurals', grade: 2 }), row({ studentId: 's2', skill: 'plurals', grade: 1 })]);
    expect(r.rows.map((x) => [x.studentId, x.code])).toEqual([['s1', '3.2'], ['s2', '3.1']]);
    expect(r.review.map((x) => [x.studentName, x.oldSkill, x.code])).toEqual([['Kid', 'plurals', '3.2'], ['Kid', 'plurals', '3.1']]);
  });

  it('merges two old skills on one code: the earlier added_at, and the more active state wins', () => {
    const r = mergeLegacyTrack([
      row({ skill: 'place-words', state: 'mastered', spacing: 6, lessonsSince: 2, addedAt: '2026-11-01T00:00:00.000Z' }),
      row({ skill: 'prepositions', state: 'active', source: 'auto', addedAt: '2026-11-10T00:00:00.000Z' }),
    ]);
    expect(r.rows).toEqual([expect.objectContaining({
      studentId: 's1', code: '3.6', state: 'active', source: 'auto', spacing: 3, lessonsSince: 0, addedAt: '2026-11-01T00:00:00.000Z',
    })]);
    expect(r.review.every((x) => x.mergedWith.length === 1)).toBe(true);
  });

  it('mastered beats removed, and a tie keeps the earlier row', () => {
    const r = mergeLegacyTrack([
      row({ skill: 'place-words', state: 'removed', removedByTeacher: true, addedAt: '2026-11-01T00:00:00.000Z' }),
      row({ skill: 'prepositions', state: 'mastered', spacing: 12, addedAt: '2026-11-05T00:00:00.000Z' }),
    ]);
    expect(r.rows[0]).toMatchObject({ state: 'mastered', spacing: 12, removedByTeacher: false, addedAt: '2026-11-01T00:00:00.000Z' });
    const tie = mergeLegacyTrack([
      row({ skill: 'prepositions', source: 'auto', addedAt: '2026-11-05T00:00:00.000Z' }),
      row({ skill: 'place-words', source: 'teacher', addedAt: '2026-11-01T00:00:00.000Z' }),
    ]);
    expect(tie.rows[0]).toMatchObject({ source: 'teacher' });
  });

  it('merges into a row that already has the code', () => {
    const r = mergeLegacyTrack([
      row({ skill: '2.2', state: 'removed', removedByTeacher: true, source: 'teacher', addedAt: '2026-11-25T00:00:00.000Z' }),
      row({ skill: 'be', state: 'active', addedAt: '2026-11-02T00:00:00.000Z' }),
    ]);
    expect(r.rows).toEqual([expect.objectContaining({ code: '2.2', state: 'active', addedAt: '2026-11-02T00:00:00.000Z' })]);
    expect(r.review.map((x) => x.oldSkill)).toEqual(['be']);
  });

  it('flags closest-code skills and lists rows it cannot map', () => {
    const r = mergeLegacyTrack([row({ skill: 'fragments', grade: 3 }), row({ skill: 'mystery' }), row({ skill: 'be', grade: 5 })]);
    expect(r.review).toEqual([expect.objectContaining({ oldSkill: 'fragments', code: '8.4', flagged: true })]);
    expect(r.unmapped.map((x) => x.skill)).toEqual(['mystery', 'be']);
    expect(r.rows.map((x) => x.code)).toEqual(['8.4']);
  });
});

describe('trackMappingSql', () => {
  const text = trackMappingSql();
  it('is one transaction that upserts merged code rows then deletes the old ones', () => {
    expect(text).toMatch(/^begin;/m);
    expect(text).toMatch(/^commit;/m);
    expect(text).toContain('insert into wp_student_skills');
    expect(text).toContain('on conflict (student_id, skill) do update');
    expect(text).toContain('delete from wp_student_skills');
    expect(text.indexOf('insert into wp_student_skills')).toBeLessThan(text.indexOf('delete from wp_student_skills'));
  });
  it('carries the whole mapping, per grade', () => {
    expect(text).toContain("(1, 'articles', '1.8')");
    expect(text).toContain("(3, 'articles', '5.3')");
    expect(text).toContain("(2, 'plurals', '3.2')");
    expect((text.match(/\(\d, '[a-z-]+', '\d+\.\d+'\)/g) ?? []).length).toBe(2 * 25 * 4);
  });
  it('keeps the earliest added_at and ranks active over mastered over removed', () => {
    expect(text).toContain('min(added_at) over');
    expect(text).toMatch(/when 'active' then 0 when 'mastered' then 1 else 2/);
  });
  it('touches only wp_ tables', () => {
    const tables = [...text.matchAll(/\b(?:from|join|into|update|using)\s+([a-z_]+)/g)].map((m) => m[1]);
    const real = tables.filter((t) => !['map', 'legacy', 'grp', 'ranked', 'set'].includes(t));
    expect(real.length).toBeGreaterThan(0);
    for (const t of real) expect(t.startsWith('wp_'), t).toBe(true);
  });
});

describe('trackReviewMarkdown', () => {
  const merged = mergeLegacyTrack([
    row({ studentName: 'Zed', skill: 'plurals', grade: 2 }),
    row({ studentId: 's2', studentName: 'Amy', skill: 'place-words', state: 'mastered' }),
    row({ studentId: 's2', studentName: 'Amy', skill: 'prepositions' }),
    row({ studentId: 's2', studentName: 'Amy', skill: 'comma-splice' }),
    row({ studentId: 's3', studentName: 'Bo', skill: 'mystery' }),
  ]);
  const md = trackMappingMd();
  function trackMappingMd() { return trackReviewMarkdown(merged, '2026-12-01'); }

  it('lists every rewritten row: student, grade, old skill, new code with its words', () => {
    expect(md).toContain('| Student | Grade | Old skill | New code | Note |');
    expect(md).toContain('| Zed | 2 | plurals | 3.2 · I can add -s and -es to make plurals. |  |');
    expect(md.indexOf('| Amy |')).toBeLessThan(md.indexOf('| Zed |'));
  });
  it('flags closest-code skills and says what merged', () => {
    expect(md).toMatch(/\| Amy \| 1 \| comma-splice \| 8\.5 · .* \| Closest code: please check \|/);
    expect(md).toMatch(/\| Amy \| 1 \| place-words \| 3\.6 · .* \| Merged with prepositions \(kept: active\) \|/);
    expect(md).toMatch(/## Please check\n/);
  });
  it('lists rows it left alone, and counts', () => {
    expect(md).toContain('| Bo | 1 | mystery |');
    expect(md).toContain('4 rows rewritten');
    expect(md).toContain('1 row left as is');
  });
});

describe('mappingTableMarkdown (the old-skill to code table Kyla checks)', () => {
  const md = mappingTableMarkdown();
  it('has a row per old skill with its code for each grade', () => {
    expect(md).toContain('| Old skill | Grade 1 | Grade 2 | Grade 3 | Grade 4 | Note |');
    expect(md).toContain('| articles | 1.8 | 1.8 | 5.3 | 5.3 |');
    expect(md).toContain('| plurals | 3.1 | 3.2 | 3.2 | 3.2 |');
    for (const k of Object.keys(LEGACY_SKILL_CODES)) expect(md).toContain(`| ${k} |`);
  });
  it('flags comma-splice and fragments: kept, but not practiced until Stage 8', () => {
    expect(md).toMatch(/\| comma-splice \| 8\.5 \| 8\.5 \| 8\.5 \| 8\.5 \| Closest code: .*Stage 8/);
    expect(md).toMatch(/\| fragments \| 8\.4 \| 8\.4 \| 8\.4 \| 8\.4 \| Closest code: .*Stage 8/);
  });
  it('says when a merge can bring back a removed skill', () => {
    expect(md).toContain("a skill you removed comes back only when two old skills land on one code and one is still active");
  });
  it('is in the generated review list, and in the review file in content/review', () => {
    expect(trackReviewMarkdown(mergeLegacyTrack([]), '2026-12-01')).toContain(md);
    const file = fs.readFileSync(path.resolve(__dirname, '../../content/review/2026-12-ladder-track-mapping.md'), 'utf8');
    expect(file).toContain(md);
  });
});
