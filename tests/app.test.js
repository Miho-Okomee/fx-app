import test from 'node:test';
import assert from 'node:assert/strict';
import { LESSONS } from '../src/lessons.js';
import { HOBBIES, CONCEPTS, helpFor } from '../src/help.js';
import { mascotSVG } from '../src/mascot.js';
import { newProgress, finishSession, currentStreak, todayXp, isUnlocked, parseNumber } from '../src/logic.js';

test('問題データが正しい形をしている', () => {
  const ids = new Set();
  const texts = new Set();
  assert.equal(new Set(LESSONS.map((l) => l.id)).size, LESSONS.length, 'レッスンIDの重複');
  for (const q of LESSONS.flatMap((l) => l.questions)) {
    assert.ok(!ids.has(q.id), `重複ID ${q.id}`);
    ids.add(q.id);
    assert.ok(q.q && q.explain, q.id);
    assert.ok(!texts.has(q.q), `重複した問題文 ${q.id}`);
    texts.add(q.q);
    if (q.options) assert.equal(new Set(q.options).size, q.options.length, q.id);
    if (q.pairs) assert.equal(new Set(q.pairs.flat()).size, q.pairs.length * 2, q.id);
    if (q.type === 'choice') assert.ok(q.answer >= 0 && q.answer < q.options.length, q.id);
    else if (q.type === 'ox') assert.equal(typeof q.answer, 'boolean', q.id);
    else if (q.type === 'input') assert.ok(Number.isFinite(q.answer) && q.unit, q.id);
    else if (q.type === 'match') assert.ok(q.pairs.length >= 2, q.id);
    else assert.fail(`不明な種類 ${q.id}`);
  }
});

test('連続日数は翌日で増え、空くと1に戻る', () => {
  const day = (d) => new Date(2026, 11, d, 12);
  let p = finishSession(newProgress(), { lessonId: 'a', xp: 10 }, day(1));
  p = finishSession(p, { xp: 10 }, day(1));
  assert.equal(p.streak, 1);
  assert.equal(todayXp(p, day(1)), 20);
  p = finishSession(p, { xp: 10 }, day(2));
  assert.equal(p.streak, 2);
  assert.equal(currentStreak(p, day(4)), 0);
  assert.equal(finishSession(p, { xp: 1 }, day(4)).streak, 1);
});

test('苦手リストとロック解除', () => {
  let p = finishSession(newProgress(), { lessonId: 'a', xp: 1, wrong: ['q1', 'q2'] });
  p = finishSession(p, { xp: 1, fixed: ['q1'] });
  assert.deepEqual(p.mistakes, ['q2']);
  const lessons = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.ok(isUnlocked(lessons, p, 1));
  assert.ok(!isUnlocked(lessons, p, 2));
});

test('数値入力は全角とカンマを許容する', () => {
  assert.equal(parseNumber('１０,０００'), 10000);
  assert.ok(Number.isNaN(parseNumber('')));
  assert.ok(Number.isNaN(parseNumber('abc')));
});

test('全問題に「簡単に」と「別の例え」がある', () => {
  for (const q of LESSONS.flatMap((l) => l.questions)) assert.ok(helpFor(q.id), q.id);
  for (const [key, c] of Object.entries(CONCEPTS)) {
    assert.ok(c.easy, key);
    assert.equal(c.like.length, HOBBIES.length, key);
    if (c.chart) for (const [i] of c.chart.marks) assert.ok(i < c.chart.points.length, key);
  }
});

test('たぬ吉の表情がすべて描ける', () => {
  for (const mood of ['normal', 'happy', 'sad', 'wow']) {
    const svg = mascotSVG(mood);
    assert.ok(svg.startsWith('<svg') && svg.includes('class="bob"'), mood);
    assert.ok(!svg.includes('undefined') && !svg.includes('NaN'), mood);
  }
});
