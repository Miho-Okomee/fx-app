// 図解ページとかみくだいた解説の形をチェックする: node scripts/check-intros.mjs src/intros/u1.js
import { renderFig } from '../src/figs.js';
import { LESSONS, introsReady } from '../src/lessons.js';
await introsReady;

const file = process.argv[2];
const { INTROS, EXPLAIN, PATCH = {} } = await import(new URL(`../${file}`, import.meta.url));
const errors = [];
const fail = (m) => errors.push(m);
const byId = new Map(LESSONS.map((l) => [l.id, l]));
const qById = new Map(LESSONS.flatMap((l) => l.questions.map((q) => [q.id, q])));

for (const [id, pages] of Object.entries(INTROS)) {
  if (!byId.has(id)) fail(`${id}: そのIDのレッスンがない`);
  if (!Array.isArray(pages) || pages.length < 3 || pages.length > 8) fail(`${id}: ページは3〜8枚`);
  pages.forEach((p, i) => {
    const at = `${id} p${i + 1}`;
    if (typeof p.title !== 'string' || !p.title || p.title.length > 24) fail(`${at}: title は1〜24文字`);
    if (!Array.isArray(p.text) || !p.text.length || p.text.length > 4) fail(`${at}: text は1〜4段落`);
    p.text?.forEach((t) => { if (typeof t !== 'string' || t.length < 10 || t.length > 140) fail(`${at}: 段落は10〜140文字: ${t}`); });
    if (p.ex != null && (typeof p.ex !== 'string' || p.ex.length > 120)) fail(`${at}: ex は120文字まで`);
    if (p.say != null && typeof p.say !== 'string') fail(`${at}: say は文字`);
    if (p.fig != null) {
      try {
        const svg = renderFig(p.fig, p.title);
        if (!svg || !svg.startsWith('<svg')) fail(`${at}: 図が描けない`);
        if (/NaN|undefined/.test(svg)) fail(`${at}: 図に NaN/undefined`);
      } catch (e) { fail(`${at}: 図でエラー ${e.message}`); }
    }
  });
  if (!pages.some((p) => p.fig)) fail(`${id}: 図が1つもない`);
}
for (const [qid, text] of Object.entries(EXPLAIN)) {
  if (!qById.has(qid)) fail(`${qid}: その問題がない`);
  if (typeof text !== 'string' || text.length < 20 || text.length > 200) fail(`${qid}: 解説は20〜200文字`);
}
for (const [qid, patch] of Object.entries(PATCH)) {
  const q = qById.get(qid);
  if (!q) { fail(`${qid}: その問題がない`); continue; }
  const bad = Object.keys(patch).filter((k) => !['q', 'options', 'pairs'].includes(k));
  if (bad.length) fail(`${qid}: 変えられるのは q / options / pairs だけ`);
  if (patch.options && (!Array.isArray(patch.options) || patch.options.length !== q.options?.length || new Set(patch.options).size !== patch.options.length)) fail(`${qid}: options は同じ数で重ならない`);
  if (patch.pairs && (!Array.isArray(patch.pairs) || patch.pairs.length !== q.pairs?.length || patch.pairs.some((p) => p[0] !== undefined && p[1].length > 18))) fail(`${qid}: pairs は同じ数、右側は18文字まで`);
}
console.log(`言いかえ ${Object.keys(PATCH).length}`);
console.log(`図解レッスン ${Object.keys(INTROS).length} / 解説 ${Object.keys(EXPLAIN).length}`);
if (errors.length) { console.log(errors.join('\n')); process.exit(1); }
console.log('OK');
