import { UNITS, LESSONS } from './lessons.js';
import { HOBBIES, helpFor } from './help.js';
import { MAX_HEARTS, DAILY_GOAL, newProgress, currentStreak, todayXp, finishSession, isUnlocked, parseNumber } from './logic.js';

const KEY = 'pips-dojo-progress';
const app = document.getElementById('app');

// 保存できない環境(プレビューやプライベートモード)でも動くようにする
function load() {
  try {
    return { ...newProgress(), ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return newProgress();
  }
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(progress));
  } catch { /* 保存不可なら今回の表示中だけ保持 */ }
}
let progress = load();
let session = null;

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...children.filter((c) => c != null));
  return node;
}

const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

function show(...nodes) {
  app.replaceChildren(...nodes.filter(Boolean));
  window.scrollTo(0, 0);
}

function home() {
  session = null;
  const xpToday = todayXp(progress);
  const stats = el('header', { class: 'stats' },
    el('span', {}, `🔥 ${currentStreak(progress)}日`),
    el('span', {}, `⭐ ${progress.xp} XP`),
    el('span', {}, `✅ ${progress.done.length}/${LESSONS.length}`));
  const goal = el('div', { class: 'card' },
    el('p', {}, xpToday >= DAILY_GOAL ? '今日の目標を達成しました！' : `今日の目標: ${xpToday} / ${DAILY_GOAL} XP`),
    el('progress', { max: DAILY_GOAL, value: Math.min(xpToday, DAILY_GOAL) }));

  let index = 0;
  const units = UNITS.map((unit) => el('section', {},
    el('h2', {}, unit.title),
    el('div', { class: 'path' }, ...unit.lessons.map((lesson) => {
      const i = index++;
      const open = isUnlocked(LESSONS, progress, i);
      const done = progress.done.includes(lesson.id);
      return el('button', {
        class: `node ${done ? 'done' : ''}`,
        disabled: !open,
        onclick: () => (lesson.guide ? showGuide(lesson) : start(lesson.questions, lesson.id)),
      }, el('span', { class: 'icon' }, done ? '👑' : open ? '▶' : '🔒'), lesson.title);
    }))));

  const review = progress.mistakes.length
    ? el('button', { class: 'primary', onclick: startReview }, `苦手を復習する（${progress.mistakes.length}問）`)
    : null;

  show(stats, el('h1', {}, 'Pips道場'), el('p', { class: 'lead' }, '1日5分で身につくFXの基礎'), goal, review, ...units,
    el('p', { class: 'note' }, '学習用のアプリです。投資の勧誘や助言ではありません。'));
}

function showGuide(lesson) {
  show(
    el('div', { class: 'top' }, el('button', { class: 'quit', 'aria-label': 'もどる', onclick: home }, '✕')),
    el('h2', { class: 'question-title' }, lesson.title),
    el('div', { class: 'card' }, ...lesson.guide.map((line) => el('p', {}, line))),
    el('p', { class: 'note' }, '非公式の学習メモです（2026年12月に公式サイトの検索結果をもとに作成）。画面や条件は変わるため、',
      el('a', { href: 'https://manual.click-sec.com/click_cfd_app-order-new/', target: '_blank', rel: 'noopener' }, '公式の操作マニュアル'),
      'で確認してください。'),
    el('button', { class: 'primary', onclick: () => start(lesson.questions, lesson.id) }, '問題に挑戦'));
}

function startReview() {
  const all = LESSONS.flatMap((l) => l.questions);
  start(shuffle(all.filter((q) => progress.mistakes.includes(q.id))).slice(0, 10), null);
}

function start(questions, lessonId) {
  session = { lessonId, queue: [...questions], total: questions.length, solved: 0, hearts: MAX_HEARTS, wrong: new Set(), ids: new Set(questions.map((q) => q.id)) };
  ask();
}

function ask() {
  const q = session.queue[0];
  const top = el('div', { class: 'top' },
    el('button', { class: 'quit', 'aria-label': 'やめる', onclick: home }, '✕'),
    el('progress', { max: session.total, value: session.solved }),
    el('span', {}, session.lessonId ? `❤️ ${session.hearts}` : '復習'));
  const body = el('div', { class: 'body' });
  const foot = el('div', { class: 'foot' });
  show(top, el('h2', { class: 'question' }, q.q), body, foot);
  if (q.candle) body.append(candle(q.candle));
  renderers[q.type](q, body, (ok) => judge(q, ok, body, foot), foot);
}

const renderers = {
  choice(q, body, answer) {
    const order = shuffle(q.options.map((text, i) => ({ text, ok: i === q.answer })));
    body.append(...order.map((o) => el('button', { class: 'option', onclick: (e) => { e.currentTarget.classList.add(o.ok ? 'right' : 'bad'); answer(o.ok); } }, o.text)));
  },
  ox(q, body, answer) {
    body.append(el('div', { class: 'ox' }, ...[[true, '○'], [false, '×']].map(([v, label]) =>
      el('button', { class: 'option', onclick: (e) => { e.currentTarget.classList.add(v === q.answer ? 'right' : 'bad'); answer(v === q.answer); } }, label))));
  },
  input(q, body, answer, foot) {
    const field = el('input', { inputmode: 'decimal', autocomplete: 'off', 'aria-label': '答え', placeholder: '数字を入力' });
    const button = el('button', { class: 'primary' }, '答え合わせ');
    const form = el('form', { onsubmit: (e) => {
      e.preventDefault();
      const value = parseNumber(field.value);
      if (Number.isNaN(value)) return field.focus();
      button.remove();
      answer(value === q.answer);
    } }, el('label', { class: 'field' }, field, el('span', {}, q.unit)), button);
    body.append(form);
  },
  match(q, body, answer) {
    let picked = null;
    let left = q.pairs.length;
    let missed = false;
    const make = (side, i) => el('button', { class: 'option', onclick: (e) => tap(side, i, e.currentTarget) }, q.pairs[i][side]);
    const column = (side) => el('div', {}, ...shuffle(q.pairs.map((_, i) => i)).map((i) => make(side, i)));
    function tap(side, i, button) {
      body.querySelectorAll('.bad').forEach((b) => b.classList.remove('bad'));
      if (!picked || picked.side === side) {
        picked?.button.classList.remove('picked');
        picked = { side, i, button };
        button.classList.add('picked');
        return;
      }
      picked.button.classList.remove('picked');
      if (picked.i === i) {
        for (const b of [picked.button, button]) { b.classList.add('right'); b.disabled = true; }
        if (--left === 0) answer(!missed);
      } else {
        missed = true;
        picked.button.classList.add('bad');
        button.classList.add('bad');
      }
      picked = null;
    }
    body.append(el('div', { class: 'match' }, column(0), column(1)));
  },
};

function judge(q, ok, body, foot) {
  body.querySelectorAll('button, input').forEach((n) => { n.disabled = true; });
  session.queue.shift();
  if (ok) {
    session.solved++;
  } else {
    session.wrong.add(q.id);
    session.queue.push(q); // 間違えた問題は最後にもう一度
    if (session.lessonId) session.hearts--;
  }
  const correct = q.type === 'ox' ? (q.answer ? '○' : '×')
    : q.type === 'choice' ? q.options[q.answer]
    : q.type === 'input' ? `${q.answer.toLocaleString('ja-JP')}${q.unit}` : null;
  const next = el('button', { class: 'primary', onclick: () => {
    if (session.hearts <= 0) failed();
    else if (session.queue.length === 0) complete();
    else ask();
  } }, '次へ');
  foot.append(el('div', { class: `feedback ${ok ? 'right' : 'bad'}`, role: 'status' },
    el('strong', {}, ok ? '正解！' : '残念…'),
    !ok && correct ? el('p', {}, `正解: ${correct}`) : null,
    el('p', {}, q.explain)), helpPanel(q), next);
  next.focus();
}

const HOBBY_KEY = 'pips-dojo-hobby';
let hobby = 0;
try {
  hobby = Math.max(0, HOBBIES.indexOf(localStorage.getItem(HOBBY_KEY)));
} catch { /* 保存不可なら最初の項目 */ }

// 解説の下の「もっと簡単に」「別の例えで」「チャートで見る」
function helpPanel(q) {
  const help = helpFor(q.id);
  if (!help) return null;
  const out = el('div', { class: 'help-out', 'aria-live': 'polite' });
  const views = [
    ['💡 もっと簡単に', () => [el('p', {}, help.easy)]],
    ['🔄 別の例えで', likeView],
    help.chart && ['📊 チャートで見る', () => [lineChart(help.chart), el('p', {}, help.chart.caption),
      el('p', { class: 'small' }, '説明用の架空の値動きです。実際の相場ではありません。')]],
  ].filter(Boolean);

  function likeView() {
    const chips = HOBBIES.map((name, i) => el('button', { class: 'chip', 'aria-pressed': String(i === hobby), onclick: () => {
      hobby = i;
      try { localStorage.setItem(HOBBY_KEY, name); } catch { /* 保存不可でも表示は変える */ }
      out.replaceChildren(...likeView());
    } }, name));
    return [el('div', { class: 'chips' }, ...chips), el('p', {}, help.like[hobby])];
  }

  const buttons = views.map(([label, view]) => el('button', { class: 'help', 'aria-pressed': 'false', onclick: (e) => {
    const open = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    buttons.forEach((b) => b.setAttribute('aria-pressed', 'false'));
    e.currentTarget.setAttribute('aria-pressed', String(open));
    out.replaceChildren(...(open ? view() : []));
  } }, label));
  return el('div', {}, el('div', { class: 'helps' }, ...buttons), out);
}

function lineChart({ points, marks, lines, caption }) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 320 180');
  svg.setAttribute('class', 'chart');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', caption);
  const add = (tag, attrs, text) => {
    const n = document.createElementNS(ns, tag);
    Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
    if (text) n.textContent = text;
    svg.append(n);
  };
  const all = [...points, ...lines.map(([v]) => v)];
  const min = Math.min(...all);
  const span = Math.max(...all) - min || 1;
  const x = (i) => 24 + (i * 272) / (points.length - 1);
  const y = (v) => 150 - ((v - min) / span) * 120;
  for (const [v, label] of lines) {
    add('line', { x1: 8, x2: 312, y1: y(v), y2: y(v), class: 'level' });
    add('text', { x: 10, y: y(v) - 5 }, label);
  }
  add('polyline', { points: points.map((v, i) => `${x(i)},${y(v)}`).join(' '), class: 'price' });
  for (const [i, label] of marks) {
    add('circle', { cx: x(i), cy: y(points[i]), r: 5, class: 'mark' });
    const anchor = x(i) < 60 ? 'start' : x(i) > 260 ? 'end' : 'middle';
    add('text', { x: x(i), y: y(points[i]) + (y(points[i]) < 50 ? -10 : 20), 'text-anchor': anchor }, label);
  }
  return svg;
}

function complete() {
  const { lessonId, wrong, total } = session;
  const perfect = wrong.size === 0;
  const xp = total * 2 + (perfect ? 5 : 0);
  // 復習では一度で正解できた問題を苦手リストから外す
  const fixed = lessonId ? [] : [...session.ids].filter((id) => !wrong.has(id));
  progress = finishSession(progress, { lessonId, xp, wrong: [...wrong], fixed });
  save();
  show(el('div', { class: 'result' },
    el('p', { class: 'big' }, '🎉'),
    el('h1', {}, perfect ? 'ノーミスでクリア！' : 'クリア！'),
    el('p', {}, `+${xp} XP　🔥 ${currentStreak(progress)}日連続`),
    el('button', { class: 'primary', onclick: home }, 'ホームへ')));
}

function failed() {
  const { lessonId, wrong } = session;
  const lesson = LESSONS.find((l) => l.id === lessonId);
  progress = { ...progress, mistakes: [...new Set([...progress.mistakes, ...wrong])] };
  save();
  show(el('div', { class: 'result' },
    el('p', { class: 'big' }, '💔'),
    el('h1', {}, 'ハートがなくなりました'),
    el('p', {}, '解説を思い出して、もう一度挑戦！'),
    el('button', { class: 'primary', onclick: () => start(lesson.questions, lesson.id) }, 'もう一度'),
    el('button', { class: 'option', onclick: home }, 'ホームへ')));
}

function candle({ open, close, high, low }) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 60 100');
  svg.setAttribute('class', 'candle');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `始値${open}、終値${close}のローソク足`);
  const add = (tag, attrs) => {
    const n = document.createElementNS(ns, tag);
    Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
    svg.append(n);
  };
  const up = close > open;
  add('line', { x1: 30, x2: 30, y1: 100 - high, y2: 100 - low, stroke: 'currentColor', 'stroke-width': 2 });
  add('rect', { x: 18, width: 24, y: 100 - Math.max(open, close), height: Math.abs(close - open), fill: up ? 'var(--card)' : 'currentColor', stroke: 'currentColor', 'stroke-width': 2 });
  return svg;
}

home();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* 使えない環境では通常のWebページとして動く */ });
}
