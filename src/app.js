import { UNITS, LESSONS } from './lessons.js';
import { HOBBIES, helpFor } from './help.js';
import { MAX_HEARTS, DAILY_GOAL, newProgress, currentStreak, todayXp, finishSession, isUnlocked, parseNumber } from './logic.js';
import { mascot } from './mascot.js';
import { play, soundOn, setSoundOn } from './sound.js';
import { confetti, countUp } from './effects.js';

const KEY = 'pips-dojo-progress';
const HOBBY_KEY = 'pips-dojo-hobby';
const UNIT_ICONS = ['💱', '🧮', '📈', '🛡️', '📱'];
const OFFSETS = [0, 48, 72, 48, 0, -48, -72, -48];
const PRAISE = ['すばらしい！', 'お見事！', 'その調子でやんす！', '正解でやんす！', 'いいね！'];
const CHEER = ['おしい！', 'ドンマイでやんす', '次はいけるでやんす！'];
const KIND = { choice: '正しいものを選ぼう', ox: '○か×で答えよう', input: '数字で答えよう', match: 'ペアをつなごう' };

const app = document.getElementById('app');

// 保存できない環境(プライベートモードなど)でも動くようにする
const storage = {
  get(key) {
    try { return localStorage.getItem(key); } catch { return null; }
  },
  set(key, value) {
    try { localStorage.setItem(key, value); } catch { /* 保存不可なら表示中だけ保持 */ }
  },
};
function load() {
  try {
    return { ...newProgress(), ...JSON.parse(storage.get(KEY)) };
  } catch {
    return newProgress();
  }
}
const save = () => storage.set(KEY, JSON.stringify(progress));

let progress = load();
let session = null;
let tab = 'learn';
let hobby = Math.max(0, HOBBIES.indexOf(storage.get(HOBBY_KEY)));
let footerObserver = null;

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) node.setAttribute(k, v === true ? '' : v);
  }
  node.append(...children.filter((c) => c != null));
  return node;
}

function html(markup) {
  const t = document.createElement('template');
  t.innerHTML = markup.trim();
  return t.content.firstElementChild;
}

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

function show(...nodes) {
  footerObserver?.disconnect();
  document.querySelectorAll('.confetti').forEach((c) => c.remove());
  app.style.paddingBottom = '';
  app.replaceChildren(...nodes.flat().filter(Boolean));
  window.scrollTo(0, 0);
  // 画面下に固定したボタン欄に隠れないよう、その高さだけ余白をとる
  const foot = app.querySelector('.lesson-foot');
  if (foot && 'ResizeObserver' in window) {
    footerObserver = new ResizeObserver(() => { app.style.paddingBottom = `${foot.offsetHeight + 20}px`; });
    footerObserver.observe(foot);
  }
}

const speaker = (mood, text) => el('div', { class: 'speaker' }, mascot(mood), el('p', { class: 'bubble' }, text));
const footer = (...buttons) => el('footer', { class: 'lesson-foot' }, ...buttons);

// ---------- ホーム ----------

function home() {
  session = null;
  const view = tab === 'review' ? reviewView() : tab === 'stats' ? statsView() : learnView();
  show(topbar(), ...view, nav());
}

function topbar() {
  const lit = todayXp(progress) > 0;
  return el('header', { class: 'topbar' },
    el('span', { class: `pill fire ${lit ? 'lit' : ''}`, title: '連続学習日数' }, el('span', { class: 'emo', 'aria-hidden': 'true' }, '🔥'), el('b', {}, `${currentStreak(progress)}日`)),
    el('span', { class: 'pill', title: '合計XP' }, el('span', { class: 'emo', 'aria-hidden': 'true' }, '⭐'), el('b', {}, `${progress.xp} XP`)),
    el('span', { class: 'pill', title: 'クリアしたレッスン' }, el('span', { class: 'emo', 'aria-hidden': 'true' }, '👑'), el('b', {}, `${progress.done.length}/${LESSONS.length}`)));
}

function nav() {
  const items = [['learn', '🏠', '学ぶ'], ['review', '🎯', '復習'], ['stats', '📊', '記録']];
  return el('nav', { class: 'tabbar', 'aria-label': 'メニュー' }, ...items.map(([id, icon, label]) =>
    el('button', { class: 'tab', 'aria-current': tab === id ? 'page' : false, onclick: () => { tab = id; play('tap'); home(); } },
      el('span', { class: 'tab-icon', 'aria-hidden': 'true' }, icon),
      label,
      id === 'review' && progress.mistakes.length ? el('span', { class: 'badge', 'aria-hidden': 'true' }, String(progress.mistakes.length)) : null)));
}

function ring(value, max) {
  const r = 22;
  const c = 2 * Math.PI * r;
  const off = c * (1 - Math.min(value / max, 1));
  return html(`<svg class="ring" viewBox="0 0 56 56" aria-hidden="true"><circle cx="28" cy="28" r="${r}" class="ring-bg"/>
    <circle cx="28" cy="28" r="${r}" class="ring-fg" stroke-dasharray="${c}" stroke-dashoffset="${off}" transform="rotate(-90 28 28)"/></svg>`);
}

function greeting() {
  const streak = currentStreak(progress);
  const xp = todayXp(progress);
  if (progress.xp === 0) return speaker('happy', 'はじめまして！たぬ吉でやんす。1日5分、いっしょにFXの基礎を学ぶでやんす！');
  if (progress.done.length === LESSONS.length) return speaker('wow', '全レッスン制覇でやんす！復習で仕上げるでやんす。');
  if (xp >= DAILY_GOAL) return speaker('happy', '今日の目標は達成でやんす！もう1レッスンいけるでやんすか？');
  if (streak > 0 && xp === 0) return speaker('normal', `${streak}日連続中でやんす。今日も1レッスンで記録をのばすでやんす！`);
  return speaker('normal', 'つづきから始めるでやんす！');
}

function learnView() {
  const xp = todayXp(progress);
  const goal = el('section', { class: 'goal card' }, ring(xp, DAILY_GOAL),
    el('div', {}, el('strong', {}, xp >= DAILY_GOAL ? '今日の目標達成！' : '今日の目標'),
      el('p', {}, `${Math.min(xp, DAILY_GOAL)} / ${DAILY_GOAL} XP`)));
  const current = LESSONS.findIndex((l, i) => isUnlocked(LESSONS, progress, i) && !progress.done.includes(l.id));

  let index = 0;
  const units = UNITS.map((unit, u) => {
    const [label, ...rest] = unit.title.split(' ');
    const stops = unit.lessons.map((lesson, j) => {
      const i = index++;
      const open = isUnlocked(LESSONS, progress, i);
      const done = progress.done.includes(lesson.id);
      const isCurrent = i === current;
      return el('div', { class: `stop ${isCurrent ? 'has-tip' : ''}`, style: `--x:${OFFSETS[j % OFFSETS.length]}px` },
        isCurrent ? el('span', { class: 'start-tip', 'aria-hidden': 'true' }, 'スタート') : null,
        el('button', {
          class: `node ${done ? 'done' : ''} ${isCurrent ? 'current' : ''}`,
          disabled: !open,
          'aria-label': `${lesson.title}${done ? '（クリア済み）' : open ? '' : '（ロック中）'}`,
          onclick: () => { play('tap'); openLesson(lesson); },
        }, el('span', { 'aria-hidden': 'true' }, done ? '★' : open ? '▶' : '🔒')),
        el('span', { class: 'node-label', 'aria-hidden': 'true' }, lesson.title));
    });
    return el('section', { class: 'unit', style: `--u:var(--u${u + 1})` },
      el('div', { class: 'unit-banner' },
        el('div', {}, el('small', {}, label), el('h2', {}, rest.join(' '))),
        el('span', { class: 'unit-icon', 'aria-hidden': 'true' }, UNIT_ICONS[u] ?? '📘')),
      el('div', { class: 'path' }, ...stops));
  });

  return [greeting(), goal, ...units, el('p', { class: 'note' }, '学習用のアプリです。投資の勧誘や助言ではありません。')];
}

function reviewView() {
  const n = progress.mistakes.length;
  return [
    el('h1', { class: 'page-title' }, '復習'),
    speaker(n ? 'normal' : 'happy', n
      ? `間違えた問題が${n}問あるでやんす。1回最大10問ずつ、やっつけるでやんす！`
      : 'ニガテな問題はゼロでやんす！レッスンで間違えた問題は、ここにたまるでやんす。'),
    n ? el('button', { class: 'btn primary wide', onclick: startReview }, `苦手を復習する（${Math.min(n, 10)}問）`) : null,
  ];
}

function hobbyChips(onChange) {
  const chips = HOBBIES.map((name, i) => el('button', { class: 'chip', 'aria-pressed': String(i === hobby), onclick: () => {
    hobby = i;
    storage.set(HOBBY_KEY, name);
    chips.forEach((c, j) => c.setAttribute('aria-pressed', String(j === i)));
    play('tap');
    onChange?.();
  } }, name));
  return el('div', { class: 'chips' }, ...chips);
}

function statsView() {
  const tiles = [
    ['🔥', `${currentStreak(progress)}日`, '連続日数'],
    ['⭐', progress.xp, '合計XP'],
    ['👑', `${progress.done.length}/${LESSONS.length}`, 'クリア'],
    ['🎯', progress.mistakes.length, '苦手な問題'],
  ];
  const sound = el('button', { class: 'switch', role: 'switch', 'aria-checked': String(soundOn()), 'aria-label': '効果音', onclick: (e) => {
    setSoundOn(!soundOn());
    e.currentTarget.setAttribute('aria-checked', String(soundOn()));
    play('tap');
  } });
  return [
    el('h1', { class: 'page-title' }, '記録'),
    el('div', { class: 'tiles' }, ...tiles.map(([emo, value, label]) => el('div', { class: 'tile card' },
      el('span', { class: 'emo', 'aria-hidden': 'true' }, emo),
      el('div', {}, el('b', {}, String(value)), el('small', {}, label))))),
    el('h2', { class: 'section-title' }, '設定'),
    el('div', { class: 'card' },
      el('div', { class: 'setting' }, el('span', {}, '効果音'), sound),
      el('div', { class: 'setting col' }, el('span', {}, '「別の例えで」に使う趣味'), hobbyChips())),
    el('p', { class: 'note' }, '学習用のアプリです。投資の勧誘や助言ではありません。'),
  ];
}

// ---------- レッスン ----------

function openLesson(lesson) {
  if (lesson.guide) showGuide(lesson);
  else start(lesson.questions, lesson.id);
}

function showGuide(lesson) {
  show(
    el('div', { class: 'lesson-top' },
      el('button', { class: 'icon-btn', 'aria-label': 'ホームにもどる', onclick: home }, '✕'),
      el('h1', { class: 'top-title' }, lesson.title)),
    speaker('normal', 'まずは手順を読むでやんす。読んだら問題に挑戦！'),
    el('ol', { class: 'steps' }, ...lesson.guide.map((line) => el('li', { class: 'card' }, line.replace(/^\d+\.\s*/, '')))),
    el('p', { class: 'note' }, '非公式の学習メモです（2026年12月に公式サイトの検索結果をもとに作成）。画面や条件は変わるため、',
      el('a', { href: 'https://manual.click-sec.com/click_cfd_app-order-new/', target: '_blank', rel: 'noopener' }, '公式の操作マニュアル'),
      'で確認してください。'),
    footer(el('button', { class: 'btn primary wide', onclick: () => start(lesson.questions, lesson.id) }, '問題に挑戦')));
}

function startReview() {
  const all = LESSONS.flatMap((l) => l.questions);
  start(shuffle(all.filter((q) => progress.mistakes.includes(q.id))).slice(0, 10), null);
}

function start(questions, lessonId) {
  session = {
    lessonId, queue: [...questions], total: questions.length, solved: 0, hearts: MAX_HEARTS,
    wrong: new Set(), ids: new Set(questions.map((q) => q.id)), combo: 0, firstTry: 0, started: Date.now(),
  };
  ask();
}

function ask() {
  const s = session;
  const q = s.queue[0];
  s.barFill = el('div', { class: 'bar-fill', style: `width:${(s.solved / s.total) * 100}%` });
  s.bar = el('div', { class: 'bar', role: 'progressbar', 'aria-label': '進み具合', 'aria-valuemin': '0', 'aria-valuemax': String(s.total), 'aria-valuenow': String(s.solved) }, s.barFill);
  s.heartsEl = s.lessonId
    ? el('span', { class: 'hearts', title: 'ハート' }, el('span', { 'aria-hidden': 'true' }, '❤️'), el('b', {}, String(s.hearts)))
    : el('span', { class: 'pill' }, '復習');
  s.speaker = el('div', { class: 'speaker' }, mascot('normal'), el('h2', { class: 'bubble question' }, q.q));
  const check = el('button', { class: 'btn primary wide', disabled: true }, 'チェックする');
  s.footer = footer(check);
  const body = el('div', { class: 'qbody' });
  show(
    el('div', { class: 'lesson-top' },
      el('button', { class: 'icon-btn', 'aria-label': 'レッスンを閉じる', onclick: confirmQuit }, '✕'),
      s.bar, s.heartsEl),
    el('p', { class: 'kind' }, KIND[q.type]),
    s.speaker,
    q.candle ? candle(q.candle) : null,
    body,
    s.footer);
  renderers[q.type](q, body, check, (ok) => judge(q, ok));
}

// 選んでから「チェックする」で答える(4択・○×)
function pickOne(items, body, check, done, cls) {
  let picked = null;
  const buttons = items.map((item, n) => el('button', { class: 'option', 'aria-pressed': 'false', onclick: () => {
    buttons.forEach((b) => b.setAttribute('aria-pressed', 'false'));
    buttons[n].setAttribute('aria-pressed', 'true');
    picked = n;
    check.disabled = false;
    play('tap');
  } }, el('span', { class: 'key', 'aria-hidden': 'true' }, String(n + 1)), item.label));
  check.onclick = () => {
    const { ok } = items[picked];
    buttons[picked].classList.add(ok ? 'right' : 'bad');
    if (!ok) buttons[items.findIndex((i) => i.ok)].classList.add('right');
    done(ok);
  };
  body.append(el('div', { class: `options ${cls}` }, ...buttons));
}

const renderers = {
  choice: (q, body, check, done) => pickOne(shuffle(q.options.map((label, i) => ({ label, ok: i === q.answer }))), body, check, done, ''),
  ox: (q, body, check, done) => pickOne([{ label: '○', ok: q.answer }, { label: '×', ok: !q.answer }], body, check, done, 'ox'),
  input(q, body, check, done) {
    const field = el('input', { inputmode: 'decimal', autocomplete: 'off', enterkeyhint: 'done', 'aria-label': '答え', placeholder: '数字を入力' });
    const hint = el('p', { class: 'hint', role: 'alert' });
    field.addEventListener('input', () => { check.disabled = !field.value.trim(); hint.textContent = ''; });
    check.onclick = () => {
      const value = parseNumber(field.value);
      if (Number.isNaN(value)) {
        hint.textContent = '数字で入力してね';
        field.classList.remove('shake');
        void field.offsetWidth;
        field.classList.add('shake');
        return;
      }
      field.classList.add(value === q.answer ? 'right' : 'bad');
      done(value === q.answer);
    };
    body.append(el('form', { onsubmit: (e) => { e.preventDefault(); if (!check.disabled) check.click(); } },
      el('label', { class: 'field' }, field, el('span', {}, q.unit)), hint));
    if (window.matchMedia?.('(pointer: fine)').matches) field.focus();
  },
  match(q, body, check, done) {
    check.textContent = 'ペアをすべてつなごう';
    let picked = null;
    let left = q.pairs.length;
    let missed = false;
    const make = (side, i) => el('button', { class: 'option', onclick: (e) => tap(side, i, e.currentTarget) }, q.pairs[i][side]);
    const column = (side) => el('div', { class: 'col' }, ...shuffle(q.pairs.map((_, i) => i)).map((i) => make(side, i)));
    function tap(side, i, button) {
      body.querySelectorAll('.bad').forEach((b) => b.classList.remove('bad'));
      if (!picked || picked.side === side) {
        picked?.button.classList.remove('picked');
        picked = { side, i, button };
        button.classList.add('picked');
        play('tap');
        return;
      }
      picked.button.classList.remove('picked');
      if (picked.i === i) {
        for (const b of [picked.button, button]) { b.classList.add('right', 'pop'); b.disabled = true; }
        play('pair');
        if (--left === 0) setTimeout(() => done(!missed), 250);
      } else {
        missed = true;
        picked.button.classList.add('bad');
        button.classList.add('bad');
        play('miss');
      }
      picked = null;
    }
    body.append(el('div', { class: 'match' }, column(0), column(1)));
  },
};

function judge(q, ok) {
  const s = session;
  app.querySelectorAll('.qbody button, .qbody input').forEach((n) => { n.disabled = true; });
  s.queue.shift();
  if (ok) {
    if (!s.wrong.has(q.id)) s.firstTry++;
    s.solved++;
    s.combo++;
  } else {
    s.combo = 0;
    s.wrong.add(q.id);
    s.queue.push(q); // 間違えた問題は最後にもう一度
    if (s.lessonId) s.hearts--;
  }
  play(ok ? 'right' : 'wrong');
  s.barFill.style.width = `${(s.solved / s.total) * 100}%`;
  s.bar.setAttribute('aria-valuenow', String(s.solved));
  if (!ok && s.lessonId) {
    s.heartsEl.querySelector('b').textContent = String(s.hearts);
    s.heartsEl.classList.add('lost');
  }
  s.speaker.firstElementChild.replaceWith(mascot(ok ? 'happy' : 'sad', ok ? 'jump' : 'shake'));

  const correct = q.type === 'ox' ? (q.answer ? '○' : '×')
    : q.type === 'choice' ? q.options[q.answer]
    : q.type === 'input' ? `${q.answer.toLocaleString('ja-JP')}${q.unit}` : null;
  const next = el('button', { class: `btn wide ${ok ? 'ok' : 'ng'}`, onclick: () => {
    if (s.hearts <= 0) failed();
    else if (s.queue.length === 0) complete();
    else ask();
  } }, 'つづける');
  s.footer.className = `lesson-foot sheet ${ok ? 'right' : 'bad'}`;
  s.footer.replaceChildren(
    el('div', { class: 'sheet-head', role: 'status' },
      el('span', { class: 'sheet-icon', 'aria-hidden': 'true' }, ok ? '✔' : '✖'),
      el('strong', {}, ok ? pick(PRAISE) : pick(CHEER)),
      ok && s.combo >= 3 ? el('span', { class: 'combo' }, `🔥 ${s.combo}連続正解`) : null),
    !ok && correct ? el('p', { class: 'answer' }, '正解：', el('b', {}, correct)) : null,
    el('p', {}, q.explain),
    helpPanel(q),
    next);
  next.focus({ preventScroll: true });
}

function confirmQuit() {
  const close = () => dlg.remove();
  const dlg = el('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'quit-title',
    onclick: (e) => { if (e.target === dlg) close(); },
    onkeydown: (e) => { if (e.key === 'Escape') close(); } },
  el('div', { class: 'dialog' },
    mascot('sad'),
    el('h2', { id: 'quit-title' }, '本当にやめるでやんすか？'),
    el('p', {}, 'このレッスンの進み具合は消えるでやんす。'),
    el('button', { class: 'btn primary wide', onclick: close }, 'つづける'),
    el('button', { class: 'btn ghost wide', onclick: home }, 'やめる')));
  app.append(dlg);
  dlg.querySelector('button').focus();
}

const stat = (label, value, color) => el('div', { class: 'stat', style: `--c:var(${color})` }, el('small', {}, label), value);

function complete() {
  const s = session;
  const perfect = s.wrong.size === 0;
  const xp = s.total * 2 + (perfect ? 5 : 0);
  // 復習では一度で正解できた問題を苦手リストから外す
  const fixed = s.lessonId ? [] : [...s.ids].filter((id) => !s.wrong.has(id));
  const streakBefore = currentStreak(progress);
  const goalBefore = todayXp(progress) >= DAILY_GOAL;
  progress = finishSession(progress, { lessonId: s.lessonId, xp, wrong: [...s.wrong], fixed });
  save();
  const streak = currentStreak(progress);
  const secs = Math.round((Date.now() - s.started) / 1000);
  const xpEl = el('b', {}, '+0');
  const title = !s.lessonId ? '復習おわり！' : perfect ? 'ノーミスでクリア！' : 'レッスンクリア！';
  show(
    el('section', { class: 'result' },
      mascot('wow', 'jump'),
      el('h1', {}, title),
      el('div', { class: 'stats-row' },
        stat('獲得XP', xpEl, '--gold-text'),
        stat('正答率', el('b', {}, `${Math.round((s.firstTry / s.total) * 100)}%`), '--ok-text'),
        stat('タイム', el('b', {}, `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`), '--accent-text')),
      streak > streakBefore ? el('div', { class: 'streak-card' }, el('span', { class: 'flame', 'aria-hidden': 'true' }, '🔥'), `${streak}日連続！`) : null,
      !goalBefore && todayXp(progress) >= DAILY_GOAL ? el('div', { class: 'streak-card goal-card' }, el('span', { class: 'flame', 'aria-hidden': 'true' }, '🎯'), '今日の目標達成！') : null),
    footer(el('button', { class: 'btn primary wide', onclick: home }, 'つづける')));
  play('complete');
  confetti();
  countUp(xpEl, xp);
}

function failed() {
  const s = session;
  const lesson = LESSONS.find((l) => l.id === s.lessonId);
  progress = { ...progress, mistakes: [...new Set([...progress.mistakes, ...s.wrong])] };
  save();
  show(
    el('section', { class: 'result' },
      mascot('sad', 'shake'),
      el('h1', {}, 'ハートがなくなったでやんす'),
      el('p', { class: 'lead' }, '間違えた問題は「復習」にたまっているでやんす。解説を思い出して、もう一度！')),
    footer(
      el('button', { class: 'btn primary wide', onclick: () => start(lesson.questions, lesson.id) }, 'もう一度'),
      el('button', { class: 'btn ghost wide', onclick: home }, 'ホームへ')));
}

// ---------- 解説の下の「もっと簡単に」「別の例えで」「チャートで見る」 ----------

function helpPanel(q) {
  const help = helpFor(q.id);
  if (!help) return null;
  const out = el('div', { class: 'help-out', 'aria-live': 'polite' });
  const likeView = () => [hobbyChips(() => out.replaceChildren(...likeView())), el('p', {}, help.like[hobby])];
  const views = [
    ['💡 もっと簡単に', () => [el('p', {}, help.easy)]],
    ['🔄 別の例えで', likeView],
    help.chart && ['📊 チャートで見る', () => [lineChart(help.chart), el('p', {}, help.chart.caption),
      el('p', { class: 'small' }, '説明用の架空の値動きです。実際の相場ではありません。')]],
  ].filter(Boolean);
  const buttons = views.map(([label, view]) => el('button', { class: 'help', 'aria-pressed': 'false', onclick: (e) => {
    const open = e.currentTarget.getAttribute('aria-pressed') !== 'true';
    buttons.forEach((b) => b.setAttribute('aria-pressed', 'false'));
    e.currentTarget.setAttribute('aria-pressed', String(open));
    out.replaceChildren(...(open ? view() : []));
    play('tap');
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
  add('rect', { x: 18, width: 24, y: 100 - Math.max(open, close), height: Math.max(Math.abs(close - open), 1), fill: up ? 'var(--card)' : 'currentColor', stroke: 'currentColor', 'stroke-width': 2 });
  return svg;
}

// 数字キーで選択、Enterで「チェックする」「つづける」
document.addEventListener('keydown', (e) => {
  if (!session || e.altKey || e.ctrlKey || e.metaKey || e.target.tagName === 'INPUT' || app.querySelector('.overlay')) return;
  const n = Number(e.key);
  if (n >= 1 && n <= 9) {
    app.querySelectorAll('.options .option:not(:disabled)')[n - 1]?.click();
  } else if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') {
    const button = app.querySelector('.lesson-foot .btn:not(:disabled)');
    if (button) {
      e.preventDefault();
      button.click();
    }
  }
});

home();

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* 使えない環境では通常のWebページとして動く */ });
}
