import test from 'node:test';
import assert from 'node:assert/strict';
import { LESSONS, introsReady } from '../src/lessons.js';
await introsReady;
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
  for (const q of LESSONS.flatMap((l) => l.questions)) assert.ok(helpFor(q), q.id);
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

test('問題は全部で500問', () => {
  assert.equal(LESSONS.flatMap((l) => l.questions).length, 500);
});

import { upgrade, rankFor, dailyQuests, claimQuests, recordTrade, awardBadges, QUEST_BONUS } from '../src/logic.js';
import { makeCandles, runTrade, judgeRules, SHOWN } from '../src/sim.js';

test('古い保存データも読み込める', () => {
  const p = upgrade({ xp: 50, streak: 2, lastDay: '2026-12-01', todayXp: 0, done: ['a'], mistakes: [] });
  assert.equal(p.stats.maxStreak, 2);
  assert.equal(p.sim.balance, 100000);
});

test('段位', () => {
  assert.equal(rankFor(0).name, '見習い');
  assert.equal(rankFor(100).name, '白帯');
  assert.equal(rankFor(99999).name, '黒帯');
  assert.equal(rankFor(99999).next, null);
});

test('クエストを全部終えるとごほうびは1日1回', () => {
  const now = new Date(2026, 11, 5, 12);
  let p = finishSession(newProgress(), { lessonId: 'a', xp: 30, perfect: true, correct: 5 }, now);
  p = recordTrade(p, { pnl: -500, score: 100, xp: 10 }, now);
  assert.ok(dailyQuests(p, now).every((q) => q.done));
  const before = p.xp;
  p = claimQuests(p, now);
  assert.equal(p.xp, before + QUEST_BONUS);
  assert.equal(claimQuests(p, now).xp, p.xp);
  assert.equal(p.sim.balance, 99500);
  assert.equal(p.stats.ruleTrades, 1);
});

test('バッジは一度だけ付く', () => {
  const p = finishSession(newProgress(), { lessonId: 'a', xp: 10 });
  const first = awardBadges(p, { lessons: 10 });
  assert.deepEqual(first.earned.map((b) => b.id), ['first']);
  assert.equal(awardBadges(first.progress, { lessons: 10 }).earned.length, 0);
});

test('模擬トレード: 損切りと利確、規律スコア', () => {
  const shown = [{ open: 150, high: 150, low: 150, close: 150 }];
  const down = [{ open: 150, high: 150.05, low: 149.7, close: 149.75 }];
  const buy = runTrade({ side: 'buy', units: 10000, slPips: 20, tpPips: 40 }, shown, down);
  assert.equal(buy.reason, 'sl');
  assert.equal(buy.pnl, -2000);
  const up = [{ open: 150, high: 150.5, low: 149.99, close: 150.4 }];
  assert.equal(runTrade({ side: 'buy', units: 10000, slPips: 20, tpPips: 40 }, shown, up).pnl, 4000);
  const gap = [{ open: 149.5, high: 149.6, low: 149.4, close: 149.5 }];
  const slip = runTrade({ side: 'buy', units: 10000, slPips: 20, tpPips: 40 }, shown, gap);
  assert.equal(slip.reason, 'slip');
  assert.ok(slip.pnl < -2000);
  assert.equal(judgeRules({ side: 'buy', units: 10000, slPips: 20, tpPips: 40 }, { balance: 100000, slope: 0.1 }).score, 100);
  assert.equal(judgeRules({ side: 'buy', units: 10000, slPips: 0, tpPips: 40 }, { balance: 100000, slope: 0.1 }).score, 20);
  assert.equal(makeCandles(7).length, SHOWN + 30);
  assert.deepEqual(makeCandles(7), makeCandles(7));
});

import { reminderPlan, REMIND_DAYS } from '../src/remind.js';

test('毎日のお知らせ: 今日勉強したら今日の分は出さない', () => {
  const now = new Date(2026, 11, 28, 9, 0);
  const all = reminderPlan(now, '20:00', { streak: 3 });
  assert.equal(all.length, REMIND_DAYS);
  assert.equal(all[0].at.getHours(), 20);
  assert.match(all[0].title, /3日連続/);
  const done = reminderPlan(now, '20:00', { studiedToday: true, streak: 3 });
  assert.equal(done.length, REMIND_DAYS - 1);
  assert.equal(done[0].at.getDate(), 29);
  assert.match(done[0].title, /3日連続/);
  // 時刻を過ぎていたら明日から
  assert.equal(reminderPlan(new Date(2026, 11, 28, 21), '20:00')[0].at.getDate(), 29);
  assert.equal(new Set(all.map((n) => n.id)).size, all.length);
});

test('解説の「図で見なおす」は、問題に合う説明ページを開く', async () => {
  const { bestPage } = await import('../src/logic.js');
  const lesson = LESSONS.find((l) => l.id === 'what-is-fx');
  const page = (id) => {
    const q = lesson.questions.find((x) => x.id === id);
    return lesson.intro[bestPage(lesson.intro, [q.q, q.explain, ...(q.options ?? [])].join(' '))].title;
  };
  assert.match(page('a1'), /ロング/);
  assert.match(page('a3'), /円安/);
  assert.ok(LESSONS.every((l) => l.intro?.length >= 3), 'すべてのレッスンに図解ページがある');
});

test('用語は文章の中で見つかり、長い言葉が優先される', async () => {
  const { termIndex, splitTerms } = await import('../src/terms.js');
  const g = [{ term: '証拠金', short: 'a' }, { term: '必要証拠金', short: 'b' }, { term: 'ロング', short: 'c' }];
  const parts = splitTerms('必要証拠金を入れてロング。ロング', termIndex(g));
  assert.deepEqual(parts.map((p) => [p.text, p.entry?.short ?? null]),
    [['必要証拠金', 'b'], ['を入れて', null], ['ロング', 'c'], ['。ロング', null]]);
  const { GLOSSARY } = await import('../src/glossary.js').catch(() => ({ GLOSSARY: [] }));
  const ids = new Set(LESSONS.map((l) => l.id));
  const words = GLOSSARY.flatMap((e) => [e.term, ...(e.also ?? [])]);
  assert.equal(new Set(words).size, words.length, '用語が重複していない');
  assert.ok(GLOSSARY.every((e) => e.short && (!e.lesson || ids.has(e.lesson))));
});

test('おさらいは、思い出せたら間隔をのばし、まちがえたら翌日にもどす', async () => {
  const { scheduleRecall, dueRecall } = await import('../src/logic.js');
  const day = (n) => new Date(2026, 0, 1 + n, 12);
  const lessons = [{ id: 'L', questions: [{ id: 'q1' }, { id: 'q2' }] }];
  let p = { ...newProgress(), done: ['L'] };
  assert.equal(dueRecall(p, lessons, day(0)).count, 2, '記録がなければクリア済みの問題はすぐ対象');
  p = scheduleRecall(p, { asked: ['q1', 'q2'], wrong: ['q2'] }, day(0));
  assert.deepEqual(p.recall.q1, { box: 0, next: '2026-01-02' });
  p = scheduleRecall(p, { asked: ['q1'] }, day(1));
  assert.equal(p.recall.q1.next, '2026-01-05', '2回目は3日後');
  assert.deepEqual(dueRecall(p, lessons, day(1)).questions.map((q) => q.id), ['q2']);
  p = scheduleRecall(p, { asked: ['q1'], wrong: ['q1'] }, day(4));
  assert.equal(p.recall.q1.next, '2026-01-06', 'まちがえたら翌日');
  assert.equal(dueRecall({ ...p, done: [] }, lessons, day(9)).count, 0, '未クリアのレッスンは対象外');
});

test('index.html と sw.js が、アプリの読み込むモジュールをすべて知っている', async () => {
  const { readFileSync } = await import('node:fs');
  const { moduleGraph } = await import('../scripts/preload.mjs');
  const html = readFileSync('index.html', 'utf8');
  const sw = readFileSync('sw.js', 'utf8');
  for (const f of moduleGraph()) {
    if (f !== 'src/app.js' && !f.startsWith('src/intros/')) assert.ok(html.includes(`href="${f}"`), `index.html に ${f} の modulepreload がない（node scripts/preload.mjs）`);
    assert.ok(sw.includes(`'${f}'`), `sw.js の FILES に ${f} がない`);
  }
});

test('バックアップのコードで、進み具合をそのまま戻せる。こわれたコードは受けつけない', async () => {
  const { exportCode, importCode } = await import('../src/logic.js');
  const p = { ...newProgress(), xp: 321, done: ['what-is-fx'], mistakes: ['a1'], checklist: { 'デモで練習': true } };
  const code = exportCode(p);
  assert.match(code, /^PIPS1-[A-Za-z0-9+/=]+$/);
  const back = importCode(`  ${code.slice(0, 20)}\n${code.slice(20)} `);
  assert.equal(back.xp, 321);
  assert.deepEqual(back.done, ['what-is-fx']);
  assert.equal(back.checklist['デモで練習'], true);
  assert.equal(importCode('PIPS1-こわれた'), null);
  assert.equal(importCode(code.slice(0, -8)), null);
  assert.equal(importCode('hello'), null);
});

test('ロット計算機：許せる損と損切り幅から、持ってよい通貨数を逆算する', async () => {
  const { lotSize } = await import('../src/tools.js');
  // 30万円の2%＝6,000円、損切り20pips（0.20円）→ 6,000 ÷ 0.20 ＝ 30,000通貨
  const r = lotSize({ balance: 300000, riskPct: 2, stopPips: 20, rate: 150 });
  assert.equal(r.riskYen, 6000);
  assert.equal(r.units, 30000);
  assert.equal(r.lossYen, 6000);
  assert.equal(r.perPipYen, 300);
  assert.equal(r.marginYen, 180000); // 30,000 × 150 ÷ 25
  assert.equal(r.leverage, 15);
  // 端数は1,000通貨単位で切り捨て（損が許せる額を超えないように）
  assert.equal(lotSize({ balance: 100000, riskPct: 1, stopPips: 30 }).units, 3000);
  // EUR/USD：1pip＝0.0001ドル。ドル円150円なら1通貨1pipで0.015円 → 6,000 ÷ (20 × 0.015) ＝ 20,000
  const e = lotSize({ balance: 300000, riskPct: 2, stopPips: 20, quote: 'usd', rate: 1.08, usdjpy: 150 });
  assert.equal(e.units, 20000);
  assert.ok(lotSize({ balance: 10000, riskPct: 1, stopPips: 50 }).tooSmall);
  assert.equal(lotSize({ balance: 0, riskPct: 2, stopPips: 20 }), null);
});

test('卒業テスト：全ユニットから2問ずつ選び、8割で合格', async () => {
  const { pickExam, examResult } = await import('../src/tools.js');
  const { UNITS } = await import('../src/lessons.js');
  let seed = 1;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const qs = pickExam(UNITS, rand);
  assert.equal(qs.length, UNITS.length * 2);
  assert.equal(new Set(qs.map((q) => q.id)).size, qs.length);
  const ids = qs.map((q) => q.id);
  assert.equal(examResult(UNITS, ids, ids.slice(0, 6)).score, 80);
  assert.ok(examResult(UNITS, ids, ids.slice(0, 6)).passed);
  const r = examResult(UNITS, ids, ids.slice(0, 7));
  assert.equal(r.passed, false);
  assert.ok(r.weak.length >= 1 && r.weak[0].lessons.length >= 1);
});

test('デモ取引ミッションと卒業テストの記録', async () => {
  const { toggleMission, recordExam } = await import('../src/logic.js');
  const { MISSIONS } = await import('../src/missions.js');
  assert.equal(new Set(MISSIONS.map((m) => m.id)).size, MISSIONS.length);
  assert.ok(MISSIONS.every((m) => LESSONS.some((l) => l.id === m.lesson)), 'ミッションの復習先レッスンがある');
  let p = toggleMission(newProgress(), 'm-tour', 10);
  assert.equal(p.xp, 10);
  p = toggleMission(p, 'm-tour', 10);
  assert.equal(p.missions['m-tour'], undefined);
  p = toggleMission(p, 'm-tour', 10);
  assert.equal(p.xp, 10, 'XPは1回だけ');
  p = recordExam(recordExam(p, 70, false), 85, true);
  assert.deepEqual(p.exam, { best: 85, tries: 2, passed: true });
  assert.equal(recordExam(p, 50, false).exam.passed, true, '一度合格したら合格のまま');
});
