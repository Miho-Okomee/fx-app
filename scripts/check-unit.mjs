// 使い方: node scripts/check-unit.mjs src/units/a.js
// 1つの担当ファイルの形と中身を確認する(他の担当ファイルは読まない)
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';

const file = process.argv[2];
const mod = await import(pathToFileURL(resolve(file)).href);
const HOBBY_COUNT = 5;
const existingConcepts = [...readFileSync(new URL('../src/help.js', import.meta.url), 'utf8').matchAll(/^  (\w+): c\(/gm)].map((m) => m[1]);
const base = readFileSync(new URL('../src/lessons.js', import.meta.url), 'utf8');
const baseTexts = new Set([...base.matchAll(/\((?:'[a-z]\d+'), '([^']+)'/g)].map((m) => m[1]));

const errors = [];
const fail = (msg) => errors.push(msg);
const ids = new Set();
const texts = new Set();
let count = 0;
const known = new Set([...existingConcepts, ...Object.keys(mod.CONCEPTS)]);

for (const [key, c] of Object.entries(mod.CONCEPTS)) {
  if (!c.easy) fail(`concept ${key}: easy がない`);
  if (!Array.isArray(c.like) || c.like.length !== HOBBY_COUNT) fail(`concept ${key}: like は${HOBBY_COUNT}個`);
  if (c.chart) {
    const { points, caption, marks = [], lines = [] } = c.chart;
    if (!Array.isArray(points) || points.length < 2 || !caption) fail(`concept ${key}: chart の形`);
    for (const [i] of marks) if (!(i >= 0 && i < points.length)) fail(`concept ${key}: marks の番号 ${i}`);
    for (const l of lines) if (typeof l[0] !== 'number') fail(`concept ${key}: lines の値`);
  }
}

for (const unit of mod.UNITS) {
  if (!/^ユニット\d+ /.test(unit.title)) fail(`ユニット名の形: ${unit.title}`);
  for (const lesson of unit.lessons) {
    if (!lesson.id || !lesson.title) fail('レッスンに id/title がない');
    if (!known.has(lesson.concept)) fail(`${lesson.id}: concept "${lesson.concept}" が未定義`);
    if (!Array.isArray(lesson.tips) || lesson.tips.length < 3 || lesson.tips.length > 5 || lesson.tips.some((t) => typeof t !== 'string' || t.length < 15)) fail(`${lesson.id}: tips は15字以上の文を3〜5個`);
    if (lesson.questions.length < 4 || lesson.questions.length > 8) fail(`${lesson.id}: 問題数 ${lesson.questions.length}`);
    for (const q of lesson.questions) {
      count++;
      if (ids.has(q.id)) fail(`重複ID ${q.id}`);
      ids.add(q.id);
      if (texts.has(q.q) || baseTexts.has(q.q)) fail(`重複した問題文 ${q.id}`);
      texts.add(q.q);
      if (!q.q || !q.explain) fail(`${q.id}: 問題文か解説がない`);
      if (q.concept && !known.has(q.concept)) fail(`${q.id}: concept 未定義`);
      if (q.type === 'choice') {
        if (q.options.length !== 4) fail(`${q.id}: 選択肢は4つ`);
        if (new Set(q.options).size !== q.options.length) fail(`${q.id}: 選択肢が重複`);
        if (!(Number.isInteger(q.answer) && q.answer >= 0 && q.answer < q.options.length)) fail(`${q.id}: answer`);
        if (q.candle) for (const k of ['open', 'close', 'high', 'low']) if (!(q.candle[k] >= 0 && q.candle[k] <= 100)) fail(`${q.id}: candle`);
      } else if (q.type === 'ox') {
        if (typeof q.answer !== 'boolean') fail(`${q.id}: ox の answer`);
      } else if (q.type === 'input') {
        if (!Number.isInteger(q.answer) || !q.unit) fail(`${q.id}: input は整数の答えと単位`);
      } else if (q.type === 'match') {
        if (q.pairs.length < 3 || q.pairs.length > 4) fail(`${q.id}: ペアは3〜4組`);
        if (new Set(q.pairs.flat()).size !== q.pairs.length * 2) fail(`${q.id}: ペアの文字が重複`);
        for (const side of q.pairs.flat()) if (side.length > 18) fail(`${q.id}: ペアの文字が長い(18字まで) ${side}`);
      } else fail(`${q.id}: 不明な種類`);
    }
  }
}
const types = {};
for (const u of mod.UNITS) for (const l of u.lessons) for (const q of l.questions) types[q.type] = (types[q.type] ?? 0) + 1;
console.log(`問題数 ${count} / レッスン数 ${mod.UNITS.flatMap((u) => u.lessons).length} / 種類`, types);
if (errors.length) {
  console.log('エラー:\n- ' + errors.join('\n- '));
  process.exit(1);
}
console.log('OK');
