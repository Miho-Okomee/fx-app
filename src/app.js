import { UNITS, LESSONS, introsReady } from './lessons.js';
import { lotSize, MIN_UNIT, pickExam, examResult, EXAM_PASS } from './tools.js';
import { MISSIONS, MISSION_XP } from './missions.js';

// 図解ページは後から届く。届く前にレッスンや問題を開こうとしたら、届いてから開く
let introsLoaded = false;
introsReady.then(() => { introsLoaded = true; });
const afterIntros = (fn) => { toast('読みこみ中でやんす…'); introsReady.then(fn); };
import { HOBBIES, helpFor } from './help.js';
import {
  bestPage, dueRecall, RECALL_SIZE, recalledToday, exportCode, importCode, toggleMission, recordExam,
  MAX_HEARTS, DAILY_GOAL, QUEST_BONUS, RULE_SCORE, BADGES, newProgress, upgrade, currentStreak, todayXp, finishSession, recordTrade,
  resetSim, isUnlocked, parseNumber, rankFor, dailyQuests, questsClaimed, claimQuests, awardBadges,
} from './logic.js';
import { renderFig } from './figs.js';
import { GLOSSARY } from './glossary.js';
import { termIndex, splitTerms } from './terms.js';
import { reminderPlan, REMIND_DAYS, REMIND_BASE_ID, DEFAULT_TIME } from './remind.js';
import { makeCandles, runTrade, judgeRules, tradeXp, trendOf, trendWord, sma, SHOWN, PIP } from './sim.js';
import { mascot } from './mascot.js';
import { play, soundOn, setSoundOn } from './sound.js';
import { confetti, countUp } from './effects.js';

const KEY = 'pips-dojo-progress';
const HOBBY_KEY = 'pips-dojo-hobby';
const UNIT_ICONS = ['💱', '🧮', '📈', '🛡️', '📱', '🌏', '🏦', '🕯️', '📐', '🧾', '💰', '🗺️', '🧘', '📜', '🏛️'];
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
    return upgrade(JSON.parse(storage.get(KEY)) ?? newProgress());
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
  // 読み上げ機能のため、どの画面にも見出し(h1)を1つ置く
  if (!app.querySelector('h1')) app.prepend(el('h1', { class: 'sr-only' }, 'Pips道場'));
  window.scrollTo(0, 0);
  // 画面下に固定したボタン欄に隠れないよう、その高さだけ余白をとる
  const foot = app.querySelector('.lesson-foot');
  if (foot && 'ResizeObserver' in window) {
    footerObserver = new ResizeObserver(() => { app.style.paddingBottom = `${foot.offsetHeight + 20}px`; });
    footerObserver.observe(foot);
  }
}

// ---------- 毎日のお知らせ(Androidアプリ版のみ) ----------
const Notes = window.Capacitor?.isNativePlatform?.() ? window.Capacitor.Plugins?.LocalNotifications : null;
const REMIND_KEY = 'pips-dojo-remind';

function remindSetting() {
  try {
    return { on: false, time: DEFAULT_TIME, asked: false, ...JSON.parse(storage.get(REMIND_KEY)) };
  } catch {
    return { on: false, time: DEFAULT_TIME, asked: false };
  }
}
const saveRemind = (patch) => storage.set(REMIND_KEY, JSON.stringify({ ...remindSetting(), ...patch }));

// 予定をいったん全部消して、今日から先の分を入れ直す(勉強した日は今日の分を出さない)
async function syncReminders() {
  if (!Notes) return;
  try {
    await Notes.cancel({ notifications: Array.from({ length: REMIND_DAYS }, (_, i) => ({ id: REMIND_BASE_ID + i })) });
    const set = remindSetting();
    if (!set.on) return;
    const plan = reminderPlan(new Date(), set.time, { studiedToday: todayXp(progress) > 0, streak: currentStreak(progress) });
    await Notes.schedule({ notifications: plan.map((n) => ({ ...n, schedule: { at: n.at, allowWhileIdle: true } })) });
  } catch { /* 通知が使えなくても学習は続けられる */ }
}

async function enableReminders(time = remindSetting().time) {
  saveRemind({ asked: true, time });
  try {
    const perm = await Notes.requestPermissions();
    if (perm.display !== 'granted') {
      saveRemind({ on: false });
      toast('通知が許可されなかったでやんす。スマホの設定からいつでも許可できるでやんす');
      return false;
    }
  } catch {
    return false;
  }
  saveRemind({ on: true });
  await syncReminders();
  toast(`🔔 毎日${time}にお知らせするでやんす`);
  return true;
}

function remindSettingRow() {
  if (!Notes) {
    return el('div', { class: 'setting col' }, el('span', {}, '毎日のお知らせ'),
      el('small', { class: 'small' }, 'Androidアプリ版で使えるでやんす。決めた時間に「今日の1レッスン」をお知らせするでやんす。'));
  }
  const set = remindSetting();
  const time = el('input', { type: 'time', class: 'time-input', value: set.time, 'aria-label': 'お知らせの時刻', disabled: !set.on,
    onchange: (e) => { saveRemind({ time: e.target.value || DEFAULT_TIME }); syncReminders(); toast(`🔔 毎日${e.target.value}にお知らせするでやんす`); } });
  const sw = el('button', { class: 'switch', role: 'switch', 'aria-checked': String(set.on), 'aria-label': '毎日のお知らせ', onclick: async () => {
    play('tap');
    if (remindSetting().on) {
      saveRemind({ on: false, asked: true });
      await syncReminders();
    } else await enableReminders(time.value);
    home();
  } });
  return el('div', { class: 'setting col' },
    el('div', { class: 'setting' }, el('span', {}, '🔔 毎日のお知らせ'), sw),
    el('label', { class: 'setting time-row' }, el('span', {}, '時刻'), time),
    el('small', { class: 'small' }, 'その日に勉強していたら、その日のお知らせは出ないでやんす。'));
}

function remindOffer() {
  if (!Notes || remindSetting().asked || remindSetting().on) return null;
  const box = el('div', { class: 'card remind-offer' },
    el('strong', {}, '🔔 毎日お知らせしてもいいでやんすか？'),
    el('p', { class: 'small' }, '決めた時間に「今日の1レッスン」をお知らせするでやんす。時間はあとで「記録」から変えられるでやんす。'),
    el('button', { class: 'btn gold wide', onclick: async () => { if (await enableReminders(DEFAULT_TIME)) box.remove(); } }, `毎日${DEFAULT_TIME}にお知らせする`),
    el('button', { class: 'btn ghost wide', onclick: () => { saveRemind({ asked: true }); box.remove(); } }, 'あとで'));
  return box;
}

// 進捗を更新して保存し、新しいバッジと昇段を返す
function commit(next) {
  const before = rankFor(progress.xp).index;
  const res = awardBadges(next, { lessons: LESSONS.length, missions: MISSIONS.length });
  progress = res.progress;
  save();
  syncReminders();
  const rank = rankFor(progress.xp);
  return { earned: res.earned, rankUp: rank.index > before ? rank : null };
}

function toast(text) {
  const t = el('div', { class: 'toast', role: 'status' }, text);
  document.body.append(t);
  setTimeout(() => t.remove(), 2600);
}

const UNIT_OF = new Map(UNITS.flatMap((u) => u.lessons.map((l) => [l.id, u.title])));

const speaker = (mood, text) => el('div', { class: 'speaker' }, mascot(mood), el('p', { class: 'bubble' }, text));
const footer = (...buttons) => el('footer', { class: 'lesson-foot' }, ...buttons);

// ---------- ホーム ----------

function home() {
  session = null;
  const view = tab === 'review' ? reviewView() : tab === 'stats' ? statsView() : tab === 'sim' ? simView() : learnView();
  show(topbar(), ...view, nav());
}

function topbar() {
  const lit = todayXp(progress) > 0;
  return el('header', { class: 'topbar' },
    el('span', { class: `pill fire ${lit ? 'lit' : ''}`, title: '連続学習日数' }, el('span', { class: 'emo', 'aria-hidden': 'true' }, '🔥'), el('b', {}, `${currentStreak(progress)}日`)),
    el('span', { class: 'pill', title: '合計XP' }, el('span', { class: 'emo', 'aria-hidden': 'true' }, '⭐'), el('b', {}, `${progress.xp} XP`)),
    el('span', { class: 'pill belt', title: '段位', style: `--belt:${rankFor(progress.xp).color}` }, el('i', { class: 'belt-dot', 'aria-hidden': 'true' }), el('b', {}, rankFor(progress.xp).name)));
}

function nav() {
  const items = [['learn', '🏠', '学ぶ'], ['review', '🎯', '復習'], ['sim', '🥋', '実戦'], ['stats', '📊', '記録']];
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
          onclick: () => { play('tap'); lessonSheet(lesson, done); },
        }, el('span', { 'aria-hidden': 'true' }, done ? '★' : open ? '▶' : '🔒')),
        el('span', { class: 'node-label', 'aria-hidden': 'true' }, lesson.title));
    });
    return el('section', { class: 'unit', style: `--u:var(--u${(u % 5) + 1})` },
      el('div', { class: 'unit-banner' },
        el('div', {}, el('small', {}, label), el('h2', {}, rest.join(' '))),
        el('span', { class: 'unit-icon', 'aria-hidden': 'true' }, UNIT_ICONS[u] ?? '📘')),
      el('div', { class: 'path' }, ...stops));
  });

  const due = dueRecall(progress, LESSONS);
  const nudge = due.count && !recalledToday(progress) ? el('button', { class: 'card recall-nudge', onclick: () => { play('tap'); start(due.questions, null, 'recall'); } },
    el('span', { 'aria-hidden': 'true' }, '🧠'), el('span', {}, el('b', {}, '今日のおさらい'), `前に習った問題を${Math.min(due.count, RECALL_SIZE)}問だけ。忘れる前に思い出すでやんす`)) : null;
  return [greeting(), nudge, questsCard(), ...units, el('p', { class: 'note' }, '学習用のアプリです。投資の勧誘や助言ではありません。')];
}

function reviewView() {
  const n = progress.mistakes.length;
  return [
    el('h1', { class: 'page-title' }, '復習'),
    speaker(n ? 'normal' : 'happy', n
      ? `間違えた問題が${n}問あるでやんす。1回最大10問ずつ、やっつけるでやんす！`
      : 'ニガテな問題はゼロでやんす！レッスンで間違えた問題は、ここにたまるでやんす。'),
    n ? el('button', { class: 'btn primary wide', onclick: startReview }, `苦手を復習する（${Math.min(n, 10)}問）`) : null,
    recallCard(),
    glossaryCard(),
  ];
}

// ---------- 用語集：問題と解説の中の言葉をタップすると意味が出る ----------
const TERMS = termIndex(GLOSSARY);

const LESSON_POS = new Map(LESSONS.map((l, i) => [l.id, i]));
// 説明ページでは、前のレッスンで習った言葉だけに下線（そのレッスンで習う言葉は本文で説明しているため）
const termsBefore = (lessonId) => {
  const here = LESSON_POS.get(lessonId) ?? 0;
  return TERMS.filter(([, e]) => e.lesson && LESSON_POS.get(e.lesson) < here);
};

function rich(text, seen, index = TERMS) {
  return splitTerms(text, index, seen).map((p) => (p.entry
    ? el('button', { class: 'term', type: 'button', onclick: (e) => { e.stopPropagation(); play('tap'); termSheet(p.entry); } }, p.text)
    : p.text));
}

function termSheet(entry) {
  const close = () => { dlg.remove(); back?.focus(); };
  const back = document.activeElement;
  const lesson = entry.lesson && LESSONS.find((l) => l.id === entry.lesson);
  const more = el('div', {});
  const dlg = el('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'term-title',
    onclick: (e) => { if (e.target === dlg) close(); },
    onkeydown: (e) => { if (e.key === 'Escape') close(); } },
  el('div', { class: 'dialog term-sheet' },
    el('p', { class: 'kind' }, '📚 用語'),
    el('h2', { id: 'term-title' }, entry.term),
    entry.also?.length ? el('p', { class: 'small' }, `（${entry.also.join('・')}）`) : null,
    el('p', { class: 'term-short' }, entry.short),
    lesson?.intro ? el('button', { class: 'btn wide', onclick: (e) => {
      e.currentTarget.remove();
      more.replaceChildren(pageViewer(lesson, `${entry.term} ${entry.short}`, entry.term));
    } }, `📖 図でくわしく（${lesson.title}）`) : null,
    more,
    el('button', { class: 'btn primary wide', onclick: close }, 'とじる')));
  app.append(dlg);
  dlg.querySelector('.btn.primary').focus();
}

function glossaryCard() {
  const list = el('ul', { class: 'glossary' });
  const sorted = [...GLOSSARY].sort((a, b) => (a.read ?? a.term).localeCompare(b.read ?? b.term, 'ja'));
  const draw = (word = '') => {
    const w = word.trim();
    const hit = sorted.filter((e) => !w || [e.term, e.read ?? '', ...(e.also ?? [])].some((x) => x.includes(w)));
    list.replaceChildren(...hit.map((e) => el('li', {},
      el('button', { class: 'term-row', onclick: () => { play('tap'); termSheet(e); } }, el('b', {}, e.term), el('span', {}, e.short)))));
    if (!hit.length) list.append(el('li', { class: 'small' }, '見つからないでやんす。別の言い方で探してみて！'));
  };
  draw();
  return el('section', { class: 'card glossary-card' },
    el('h2', {}, '📚 用語集'),
    el('p', { class: 'small' }, `${GLOSSARY.length}語。問題や解説の中の下線つきの言葉も、タップすると意味が見られるでやんす。`),
    el('input', { type: 'search', class: 'glossary-search', placeholder: '言葉でさがす（例：ロング）', 'aria-label': '用語をさがす', oninput: (e) => draw(e.target.value) }),
    list);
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

function rankCard() {
  const r = rankFor(progress.xp);
  const pct = r.next ? ((progress.xp - r.min) / (r.next.min - r.min)) * 100 : 100;
  return el('section', { class: 'card rank-card', style: `--belt:${r.color}` },
    el('div', { class: 'belt-big', 'aria-hidden': 'true' }),
    el('div', { class: 'rank-body' },
      el('small', {}, '段位'),
      el('strong', {}, r.name),
      el('div', { class: 'qbar' }, el('i', { style: `width:${pct}%` })),
      el('small', {}, r.next ? `${r.next.name}まで あと${r.next.min - progress.xp}XP` : '最高段位でやんす！')));
}

function statsView() {
  const tiles = [
    ['🔥', `${currentStreak(progress)}日`, '連続日数'],
    ['⭐', progress.xp, '合計XP'],
    ['👑', `${progress.done.length}/${LESSONS.length}`, 'クリア'],
    ['✅', progress.stats.correct, '一度で正解'],
    ['💎', progress.stats.perfect, 'ノーミス'],
    ['🥋', progress.stats.ruleTrades, 'ルールを守った取引'],
  ];
  const sound = el('button', { class: 'switch', role: 'switch', 'aria-checked': String(soundOn()), 'aria-label': '効果音', onclick: (e) => {
    setSoundOn(!soundOn());
    e.currentTarget.setAttribute('aria-checked', String(soundOn()));
    play('tap');
  } });
  const got = BADGES.filter((b) => progress.badges.includes(b.id)).length;
  return [
    el('h1', { class: 'page-title' }, '記録'),
    rankCard(),
    el('div', { class: 'tiles' }, ...tiles.map(([emo, value, label]) => el('div', { class: 'tile card' },
      el('span', { class: 'emo', 'aria-hidden': 'true' }, emo),
      el('div', {}, el('b', {}, String(value)), el('small', {}, label))))),
    el('h2', { class: 'section-title' }, `バッジ ${got}/${BADGES.length}`),
    el('div', { class: 'badges' }, ...BADGES.map((b) => {
      const has = progress.badges.includes(b.id);
      return el('div', { class: `badge-item ${has ? '' : 'locked'}`, title: b.desc },
        el('span', { class: 'badge-icon', 'aria-hidden': 'true' }, has ? b.icon : '🔒'),
        el('b', {}, b.name), el('small', {}, b.desc));
    })),
    el('h2', { class: 'section-title' }, '設定'),
    el('div', { class: 'card' },
      el('div', { class: 'setting' }, el('span', {}, '効果音'), sound),
      remindSettingRow(),
      el('div', { class: 'setting col' }, el('span', {}, '「別の例えで」に使う趣味'), hobbyChips())),
    backupCard(),
    el('p', { class: 'note' }, '学習用のアプリです。投資の勧誘や助言ではありません。'),
  ];
}

// ---------- 進み具合のバックアップ ----------
function backupCard() {
  const out = el('div', {});
  const copy = async () => {
    const code = exportCode(progress);
    play('tap');
    try {
      await navigator.clipboard.writeText(code);
      toast('コードをコピーしたでやんす。メモアプリなどに貼って保存してね');
    } catch {
      // コピーできない環境では、コードを表示して自分で選んでもらう
      const box = el('textarea', { class: 'backup-code', readonly: true, rows: '4', 'aria-label': 'バックアップのコード' });
      box.value = code;
      out.replaceChildren(el('p', { class: 'small' }, '下のコードを長押しして、すべて選んでコピーしてね。'), box);
      box.select();
    }
  };
  return el('section', { class: 'card backup' },
    el('h2', {}, '💾 進み具合のバックアップ'),
    el('p', { class: 'small' }, '進み具合はこの端末の中だけに保存されているでやんす。機種変更やアプリの入れなおしの前に、コードを保存しておくと安心でやんす。'),
    el('div', { class: 'backup-btns' },
      el('button', { class: 'btn', onclick: copy }, '📋 コードをコピー'),
      el('button', { class: 'btn', onclick: restoreSheet }, '↩️ コードから戻す')),
    out);
}

function restoreSheet() {
  const close = () => dlg.remove();
  const box = el('textarea', { class: 'backup-code', rows: '5', placeholder: 'PIPS1- ではじまるコードを貼りつけ', 'aria-label': 'バックアップのコード' });
  const msg = el('p', { class: 'small', role: 'status' });
  const apply = () => {
    const next = importCode(box.value);
    if (!next) {
      msg.textContent = 'コードが読めなかったでやんす。最初から最後まで、ぜんぶ貼れているか確かめてね。';
      play('wrong');
      return;
    }
    if (!confirm(`今の進み具合（${progress.xp}XP・${progress.done.length}レッスン）が、コードの内容（${next.xp}XP・${next.done.length}レッスン）に置きかわるでやんす。よいでやんすか？`)) return;
    progress = next;
    save();
    syncReminders();
    close();
    home();
    toast('進み具合をもとに戻したでやんす！');
  };
  const dlg = el('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'restore-title',
    onclick: (e) => { if (e.target === dlg) close(); },
    onkeydown: (e) => { if (e.key === 'Escape') close(); } },
  el('div', { class: 'dialog term-sheet' },
    el('h2', { id: 'restore-title' }, 'コードから戻す'),
    el('p', { class: 'small' }, '保存しておいたコードを貼りつけてね。'),
    box, msg,
    el('button', { class: 'btn primary wide', onclick: apply }, '戻す'),
    el('button', { class: 'btn ghost wide', onclick: close }, 'やめる')));
  app.append(dlg);
  box.focus();
}

function questsCard() {
  const quests = dailyQuests(progress);
  const claimed = questsClaimed(progress);
  const ready = quests.every((q) => q.done) && !claimed;
  return el('section', { class: 'card quests' },
    el('div', { class: 'card-head' }, el('strong', {}, '今日のクエスト'), el('small', {}, claimed ? 'ごほうび受け取り済み' : `ぜんぶで🎁 +${QUEST_BONUS}XP`)),
    ...quests.map((q) => el('div', { class: `quest ${q.done ? 'done' : ''}` },
      el('span', { class: 'emo', 'aria-hidden': 'true' }, q.done ? '✅' : q.icon),
      el('div', { class: 'quest-body' }, el('span', {}, q.label), el('div', { class: 'qbar' }, el('i', { style: `width:${Math.min(q.value / q.goal, 1) * 100}%` }))),
      el('small', {}, `${Math.min(q.value, q.goal)}/${q.goal}`))),
    ready ? el('button', { class: 'btn gold wide chest', onclick: () => {
      const { earned, rankUp } = commit(claimQuests(progress));
      play('complete');
      confetti();
      toast(`🎁 +${QUEST_BONUS}XP ゲット！${rankUp ? `　${rankUp.name}に昇段！` : ''}${earned.length ? `　バッジ「${earned[0].name}」` : ''}`);
      home();
    } }, '🎁 ごほうびを受け取る') : null);
}

// 結果画面に出す、新しいバッジと昇段
function rewards(earned, rankUp) {
  if (!earned.length && !rankUp) return null;
  return el('div', { class: 'rewards' },
    rankUp ? el('div', { class: 'reward rank-up', style: `--belt:${rankUp.color}` }, el('i', { class: 'belt-dot', 'aria-hidden': 'true' }), `昇段！ ${rankUp.name}になったでやんす`) : null,
    ...earned.map((b) => el('div', { class: 'reward' }, el('span', { 'aria-hidden': 'true' }, b.icon), `バッジ獲得「${b.name}」`)));
}

// ---------- 実戦道場(模擬トレード) ----------

const CHECKLIST = [
  ['lessons', 'レッスンの8割以上をクリアした', (p) => p.done.length >= Math.ceil(LESSONS.length * 0.8)],
  ['trades', 'ルールを守った模擬トレードが30回', (p) => p.stats.ruleTrades >= 30],
  ['score', '直近20回の規律スコアの平均が80点以上', (p) => p.sim.history.length >= 20 && avgScore(p, 20) >= RULE_SCORE],
  ['exam', `卒業テストで${EXAM_PASS}点以上をとった`, (p) => p.exam.passed],
  ['missions', 'デモ取引ミッションをすべてクリアした', (p) => MISSIONS.every((m) => p.missions[m.id])],
  ['demo', '金融庁に登録された会社のデモ口座で1か月練習した'],
  ['money', '生活費とは別の、なくなっても困らないお金だけを使うと決めた'],
  ['limit', '1回の損失を資金の1〜2%までと決めて書き出した'],
  ['rules', '入る条件・損切り・利確・見送る条件を紙に書いた'],
  ['small', '最初は最小の取引単位から始めると決めた'],
];
const avgScore = (p, n) => {
  const h = p.sim.history.slice(0, n);
  return h.length ? Math.round(h.reduce((a, t) => a + t.score, 0) / h.length) : 0;
};
const yen = (v) => `${v < 0 ? '−' : v > 0 ? '+' : ''}${Math.abs(v).toLocaleString('ja-JP')}円`;

function checklistCard() {
  const rows = CHECKLIST.map(([id, label, auto]) => {
    const ok = auto ? auto(progress) : !!progress.checklist[id];
    const mark = el('span', { class: `check ${ok ? 'on' : ''}`, 'aria-hidden': 'true' }, ok ? '✔' : '');
    if (auto) return el('li', { class: 'check-row auto' }, mark, el('span', {}, label, el('small', {}, '（自動で判定）')));
    return el('li', {}, el('button', { class: 'check-row', role: 'checkbox', 'aria-checked': String(ok), onclick: () => {
      progress = { ...progress, checklist: { ...progress.checklist, [id]: !ok } };
      save();
      play('tap');
      home();
    } }, mark, el('span', {}, label)));
  });
  const n = CHECKLIST.filter(([id, , auto]) => (auto ? auto(progress) : progress.checklist[id])).length;
  return el('section', { class: 'card' },
    el('div', { class: 'card-head' }, el('strong', {}, '本番前チェックリスト'), el('small', {}, `${n}/${CHECKLIST.length}`)),
    el('div', { class: 'qbar' }, el('i', { style: `width:${(n / CHECKLIST.length) * 100}%` })),
    el('ul', { class: 'checklist' }, ...rows),
    el('p', { class: 'small' }, '全部そろっても、損をしないとは限らないでやんす。小さく始めて、ルールを守り続けることが一番の守りでやんす。'));
}

function simView() {
  const { balance, history } = progress.sim;
  return [
    el('h1', { class: 'page-title' }, '実戦道場'),
    speaker('normal', '架空のお金と架空の値動きで練習する場所でやんす。もうけより「ルールを守れたか」で点がつくでやんす！'),
    el('div', { class: 'tiles' },
      ...[['💴', `${balance.toLocaleString('ja-JP')}円`, '仮想資金'], ['🧮', history.length, '取引回数'],
        ['🛡️', history.length ? `${avgScore(progress, 10)}点` : '—', '規律スコア（直近10回）'], ['🥋', progress.stats.ruleTrades, 'ルールを守れた回数']]
        .map(([emo, value, label]) => el('div', { class: 'tile card' }, el('span', { class: 'emo', 'aria-hidden': 'true' }, emo),
          el('div', {}, el('b', {}, String(value)), el('small', {}, label))))),
    el('button', { class: 'btn primary wide', onclick: newTrade }, '模擬トレードを始める'),
    balance < 50000 ? el('button', { class: 'btn ghost wide', onclick: () => { progress = resetSim(progress); save(); home(); } }, '仮想資金を10万円に戻す') : null,
    history.length ? el('section', { class: 'card history' },
      el('strong', {}, '最近の取引'),
      el('ul', {}, ...history.slice(0, 5).map((t) => el('li', {},
        el('span', {}, t.day.slice(5).replace('-', '/')),
        el('b', { class: t.pnl > 0 ? 'plus' : t.pnl < 0 ? 'minus' : '' }, t.pnl === 0 ? '±0円' : yen(t.pnl)),
        el('span', { class: t.score >= RULE_SCORE ? 'plus' : 'minus' }, `${t.score}点`))))) : null,
    toolsCard(),
    checklistCard(),
    el('p', { class: 'note' }, '練習用の架空の値動きです。実際の相場や将来の値動きとは関係ありません。'),
  ];
}

function tradeChart(candles, { entry, sl, tp } = {}) {
  const ns = 'http://www.w3.org/2000/svg';
  const W = 320;
  const H = 200;
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.setAttribute('class', 'trade-chart');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `架空のドル円のチャート。最新の値段は${candles.at(-1).close.toFixed(3)}円`);
  const add = (tag, attrs, text) => {
    const n = document.createElementNS(ns, tag);
    Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
    if (text) n.textContent = text;
    svg.append(n);
    return n;
  };
  const total = SHOWN + 30;
  const levels = [entry, sl, tp].filter((v) => v != null);
  const lo = Math.min(...candles.map((c) => c.low), ...levels);
  const hi = Math.max(...candles.map((c) => c.high), ...levels);
  const pad = (hi - lo) * 0.08 || 0.1;
  const y = (v) => 10 + ((hi + pad - v) / (hi - lo + pad * 2)) * (H - 20);
  const step = (W - 44) / total;
  const x = (i) => 4 + i * step + step / 2;
  add('line', { x1: x(SHOWN - 0.5), x2: x(SHOWN - 0.5), y1: 0, y2: H, class: 'now-line' });
  candles.forEach((c, i) => {
    const up = c.close >= c.open;
    add('line', { x1: x(i), x2: x(i), y1: y(c.high), y2: y(c.low), class: up ? 'up' : 'down' });
    add('rect', { x: x(i) - step * 0.35, width: step * 0.7, y: y(Math.max(c.open, c.close)), height: Math.max(Math.abs(y(c.open) - y(c.close)), 1), class: up ? 'up' : 'down' });
  });
  const m = sma(candles);
  add('polyline', { points: m.map((v, i) => (v == null ? null : `${x(i)},${y(v)}`)).filter(Boolean).join(' '), class: 'sma' });
  for (const [v, label, cls] of [[tp, '利確', 'tp'], [sl, '損切り', 'sl'], [entry, '約定', 'entry']]) {
    if (v == null) continue;
    add('line', { x1: 0, x2: W - 40, y1: y(v), y2: y(v), class: `lv ${cls}` });
    add('text', { x: W - 38, y: y(v) + 4, class: `lv-text ${cls}` }, label);
  }
  add('text', { x: W - 38, y: 12, class: 'axis' }, hi.toFixed(2));
  add('text', { x: W - 38, y: H - 4, class: 'axis' }, lo.toFixed(2));
  return svg;
}

function seg(label, options, value, onPick, hint) {
  const buttons = options.map(([v, text]) => el('button', { class: 'seg-btn', 'aria-pressed': String(v === value), onclick: () => {
    buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i][0] === v)));
    play('tap');
    onPick(v);
  } }, text));
  return el('div', { class: 'seg-group', role: 'group', 'aria-label': label }, el('span', { class: 'seg-label' }, label),
    hint ? el('span', { class: 'seg-hint' }, hint) : null, el('div', { class: 'seg' }, ...buttons));
}

// 実戦道場の「遊び方」：はじめての人向けに4つの手順を説明
const HOWTO_KEY = 'pips-dojo-sim-howto';
function howTo() {
  const first = !localStorage.getItem(HOWTO_KEY);
  localStorage.setItem(HOWTO_KEY, '1');
  const steps = [
    ['👀 流れを見る', 'グラフの点線は「移動平均線」（最近の値段の平均）。点線が右上がりなら上がりぎみ、右下がりなら下がりぎみの目安でやんす。'],
    ['🧭 向きを選ぶ', '上がりそうなら「買い」（ロング）、下がりそうなら「売り」（ショート）。わからない時は「見送る」も立派な選択でやんす。'],
    ['🛑 損切りを決める', '「ここまで逆に動いたら負けを認めてやめる」幅でやんす。最大の損失が資金の2%以下になるように、数量と組み合わせるでやんす。'],
    ['🎯 利確を決める', '「ここまで来たらもうけを確定する」幅でやんす。損切りの幅以上にすると、勝率が半分くらいでもプラスを目指しやすいでやんす。'],
  ];
  const body = el('ol', { class: 'howto-steps' }, ...steps.map(([h, t]) => el('li', {}, el('b', {}, h), el('span', {}, t))));
  const box = el('details', { class: 'card howto', open: first },
    el('summary', {}, '❓ 遊び方（4つの手順）'), body,
    el('p', { class: 'small' }, '点数は「もうけ」ではなく「ルールを守れたか」でつくでやんす。'));
  return box;
}

function newTrade() {
  const candles = makeCandles(Math.floor(Math.random() * 1e9));
  const t = { shown: candles.slice(0, SHOWN), hidden: candles.slice(SHOWN), side: null, units: 1000, slPips: 0, tpPips: 0 };
  const chartBox = el('div', { class: 'chart-box' });
  const risk = el('div', { class: 'risk card', 'aria-live': 'polite' });
  const entryBtn = el('button', { class: 'btn primary wide', disabled: true, onclick: () => enter(t) }, 'エントリー');
  const last = t.shown.at(-1).close;
  const preview = () => {
    const dir = t.side === 'sell' ? -1 : 1;
    const entry = t.side ? (t.side === 'buy' ? last + 0.002 : last) : null;
    chartBox.replaceChildren(tradeChart(t.shown, entry == null ? {} : {
      entry, sl: t.slPips ? entry - dir * t.slPips * PIP : null, tp: t.tpPips ? entry + dir * t.tpPips * PIP : null,
    }));
    entryBtn.disabled = !t.side;
    if (!t.side) {
      risk.replaceChildren(el('p', {}, '買うか売るかを選ぶと、最大の損失と目標の利益がここに出るでやんす。'));
      return;
    }
    const loss = t.slPips ? Math.round(t.slPips * PIP * t.units) : null;
    const pct = loss == null ? null : Math.round((loss / progress.sim.balance) * 1000) / 10;
    const gain = t.tpPips ? Math.round(t.tpPips * PIP * t.units) : null;
    risk.replaceChildren(...[
      el('div', { class: `risk-row ${loss == null || pct > 2 ? 'warn' : 'safe'}` }, el('span', {}, '最大の損失'),
        el('b', {}, loss == null ? '決まっていない ⚠️' : `${loss.toLocaleString('ja-JP')}円（資金の${pct.toFixed(1)}%）`)),
      el('div', { class: 'risk-row' }, el('span', {}, '目標の利益'), el('b', {}, gain == null ? '決まっていない' : `${gain.toLocaleString('ja-JP')}円`)),
      loss != null && gain != null ? el('div', { class: `risk-row ${gain >= loss ? 'safe' : 'warn'}` }, el('span', {}, 'リスクリワード'), el('b', {}, `1 : ${(gain / loss).toFixed(1)}`)) : null].filter(Boolean));
  };
  const hint = el('p', { class: 'bubble' }, '点線は20本の移動平均線でやんす。流れを見て、買う・売る・見送るを決めるでやんす。');
  show(
    el('div', { class: 'lesson-top' },
      el('button', { class: 'icon-btn', 'aria-label': '実戦道場にもどる', onclick: home }, '✕'),
      el('h1', { class: 'top-title' }, 'USD/JPY（架空）'),
      el('span', { class: 'pill' }, `${last.toFixed(3)}円`)),
    chartBox,
    el('div', { class: 'speaker' }, mascot('normal'), hint),
    howTo(),
    seg('方向', [['buy', '買い'], ['sell', '売り']], null, (v) => { t.side = v; preview(); }, '上がりそう→買い、下がりそう→売り'),
    seg('数量', [[1000, '1,000通貨'], [5000, '5,000'], [10000, '1万']], t.units, (v) => { t.units = v; preview(); }, '多いほど、もうけも損も大きくなる'),
    seg('損切り', [[0, 'なし'], [10, '10pips'], [20, '20'], [30, '30'], [50, '50']], t.slPips, (v) => { t.slPips = v; preview(); }, '逆に動いたら、ここで自動で負けを確定（1pip＝0.01円）'),
    seg('利確', [[0, 'なし'], [10, '10pips'], [20, '20'], [40, '40'], [60, '60']], t.tpPips, (v) => { t.tpPips = v; preview(); }, 'ここまで来たら、自動でもうけを確定'),
    risk,
    footer(entryBtn, el('button', { class: 'btn ghost wide', onclick: () => pass(t) }, '今回は見送る')));
  preview();
}

function reveal(t, upto, levels, done) {
  const box = app.querySelector('.chart-box');
  let k = 0;
  const step = () => {
    k++;
    box.replaceChildren(tradeChart([...t.shown, ...t.hidden.slice(0, k)], levels));
    if (k <= upto) setTimeout(step, 70);
    else done();
  };
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    box.replaceChildren(tradeChart([...t.shown, ...t.hidden.slice(0, upto + 1)], levels));
    done();
  } else step();
}

function enter(t) {
  app.querySelectorAll('.seg-btn, .lesson-foot .btn').forEach((b) => { b.disabled = true; });
  const order = { side: t.side, units: t.units, slPips: t.slPips, tpPips: t.tpPips };
  const res = runTrade(order, t.shown, t.hidden);
  const rules = judgeRules(order, { balance: progress.sim.balance, slope: trendOf(t.shown) });
  play('tap');
  reveal(t, res.at, { entry: res.entry, sl: res.sl, tp: res.tp }, () => {
    const xp = tradeXp(rules.score);
    const { earned, rankUp } = commit(recordTrade(progress, { pnl: res.pnl, score: rules.score, xp }));
    const reasons = { sl: '損切りで決済', tp: '利確で決済', slip: '急変で損切りを飛び越えて決済（スリッページ）', time: '30本たったので決済' };
    tradeResult(rules, xp, earned, rankUp,
      el('p', { class: 'trade-pnl' }, el('span', {}, reasons[res.reason]), el('b', { class: res.pnl > 0 ? 'plus' : res.pnl < 0 ? 'minus' : '' }, yen(res.pnl))));
  });
}

function pass(t) {
  app.querySelectorAll('.seg-btn, .lesson-foot .btn').forEach((b) => { b.disabled = true; });
  const flat = trendWord(trendOf(t.shown)) === 'flat';
  const score = flat ? 100 : RULE_SCORE;
  const rules = { score, checks: [{ ok: true, label: '見送りを選んだ', tip: flat ? '流れがはっきりしない場面での見送りは、立派な判断でやんす。' : '見送りもルールのうちでやんす。流れは出ていたので、条件に合えば小さく入る練習もしてみるでやんす。' }] };
  reveal(t, t.hidden.length - 1, {}, () => {
    const xp = tradeXp(score);
    const { earned, rankUp } = commit(recordTrade(progress, { pnl: 0, score, xp }));
    tradeResult(rules, xp, earned, rankUp, el('p', { class: 'trade-pnl' }, el('span', {}, '見送ったので損益なし'), el('b', {}, '±0円')));
  });
}

function tradeResult(rules, xp, earned, rankUp, pnlLine) {
  const good = rules.score >= RULE_SCORE;
  play(good ? 'right' : 'wrong');
  if (good) confetti(40);
  app.querySelector('.speaker .mascot').replaceWith(mascot(good ? 'happy' : 'sad', good ? 'jump' : 'shake'));
  const foot = app.querySelector('.lesson-foot');
  foot.className = `lesson-foot sheet ${good ? 'right' : 'bad'}`;
  foot.replaceChildren(...[
    el('div', { class: 'sheet-head', role: 'status' },
      el('span', { class: 'sheet-icon', 'aria-hidden': 'true' }, good ? '✔' : '✖'),
      el('strong', {}, `規律スコア ${rules.score}点`),
      el('span', { class: 'combo' }, `+${xp}XP`)),
    pnlLine,
    el('ul', { class: 'rule-list' }, ...rules.checks.map((c) => el('li', { class: c.ok ? 'ok' : 'ng' },
      el('b', {}, `${c.ok ? '✔' : '✖'} ${c.label}`), c.ok ? null : el('small', {}, c.tip), c.ok && c.id == null ? el('small', {}, c.tip) : null))),
    el('p', { class: 'small' }, good ? '勝ち負けに関係なく、ルールを守れたことが一番の収穫でやんす。' : '結果がプラスでも、ルールを外れた取引は本番では大きな損につながりやすいでやんす。'),
    rewards(earned, rankUp),
    el('button', { class: `btn wide ${good ? 'ok' : 'ng'}`, onclick: home }, 'つづける')].filter(Boolean));
  foot.querySelector('.btn').focus({ preventScroll: true });
}

// ---------- レッスン ----------

function lessonSheet(lesson, done) {
  if (!introsLoaded) { afterIntros(() => lessonSheet(lesson, done)); return; }
  const close = () => dlg.remove();
  const dlg = el('div', { class: 'overlay', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'sheet-title',
    onclick: (e) => { if (e.target === dlg) close(); },
    onkeydown: (e) => { if (e.key === 'Escape') close(); } },
  el('div', { class: 'dialog lesson-sheet' },
    el('p', { class: 'kind' }, UNIT_OF.get(lesson.id)),
    el('h2', { id: 'sheet-title' }, lesson.title),
    el('p', {}, `${lesson.questions.length}問${done ? '・クリア済み' : ''}`),
    done ? el('button', { class: 'btn wide', onclick: () => showTips(lesson) }, lesson.intro ? '📖 図で学び直す' : '📖 ポイントを読み直す') : null,
    el('button', { class: 'btn primary wide', onclick: () => (done ? start(lesson.questions, lesson.id) : showTips(lesson)) }, done ? 'もう一度' : 'スタート')));
  app.append(dlg);
  dlg.querySelector('.btn.primary').focus();
}

// 図解つきの説明を1ページずつ見せる
function showIntro(lesson, i = 0) {
  if (!introsLoaded) { afterIntros(() => showIntro(lesson, i)); return; }
  const pages = lesson.intro;
  const index = termsBefore(lesson.id);
  const seen = new Set();
  const page = pages[i];
  const last = i === pages.length - 1;
  show(
    el('div', { class: 'lesson-top' },
      el('button', { class: 'icon-btn', 'aria-label': 'ホームにもどる', onclick: home }, '✕'),
      el('div', { class: 'bar', role: 'progressbar', 'aria-valuemin': '1', 'aria-valuemax': String(pages.length), 'aria-valuenow': String(i + 1), 'aria-label': '説明の進み具合' },
        el('div', { class: 'bar-fill', style: `width:${((i + 1) / pages.length) * 100}%` })),
      el('span', { class: 'page-count' }, `${i + 1}/${pages.length}`)),
    speaker(i === pages.length - 1 ? 'happy' : 'normal', page.say ?? ''),
    el('article', { class: 'card intro-page' },
      el('h2', {}, page.title),
      page.fig ? html(renderFig(page.fig, page.title) ?? '<span></span>') : null,
      ...page.text.map((p) => el('p', {}, ...rich(p, seen, index))),
      page.ex ? el('div', { class: 'example' }, ...page.ex.split('\n').map((p) => el('p', {}, p))) : null,
      last && lesson.guide ? el('p', { class: 'small' }, el('a', { href: 'https://manual.click-sec.com/click_cfd_app-order-new/', target: '_blank', rel: 'noopener' }, '公式の操作マニュアルを開く')) : null),
    footer(el('div', { class: 'intro-nav' },
      i > 0 ? el('button', { class: 'btn', onclick: () => { play('tap'); showIntro(lesson, i - 1); } }, 'もどる') : null,
      el('button', { class: 'btn primary', onclick: () => { play('tap'); last ? start(lesson.questions, lesson.id) : showIntro(lesson, i + 1); } }, last ? '問題に挑戦' : '次へ'))));
}

function showTips(lesson) {
  if (!introsLoaded) { afterIntros(() => showTips(lesson)); return; }
  if (lesson.intro) {
    showIntro(lesson);
    return;
  }
  const tips = lesson.tips ?? lesson.guide;
  show(
    el('div', { class: 'lesson-top' },
      el('button', { class: 'icon-btn', 'aria-label': 'ホームにもどる', onclick: home }, '✕'),
      el('h1', { class: 'top-title' }, lesson.title)),
    speaker('normal', 'まずはポイントを読むでやんす。読んだら問題に挑戦！'),
    el('ol', { class: 'steps' }, ...tips.map((line) => el('li', { class: 'card' }, line.replace(/^\d+\.\s*/, '')))),
    lesson.guide ? el('p', { class: 'note' }, '非公式の学習メモです（2026年12月に公式サイトの検索結果をもとに作成）。画面や条件は変わるため、',
      el('a', { href: 'https://manual.click-sec.com/click_cfd_app-order-new/', target: '_blank', rel: 'noopener' }, '公式の操作マニュアル'),
      'で確認してください。') : null,
    footer(el('button', { class: 'btn primary wide', onclick: () => start(lesson.questions, lesson.id) }, '問題に挑戦')));
}

// 今日のおさらい：クリアしたレッスンの問題を、忘れかけたころにもう一度
function recallCard() {
  const { count, questions } = dueRecall(progress, LESSONS);
  if (!progress.done.length) {
    return el('section', { class: 'card recall-card' }, el('h2', {}, '🧠 今日のおさらい'),
      el('p', { class: 'small' }, 'レッスンをクリアすると、忘れかけたころに問題がもう一度出てくるでやんす。'));
  }
  return el('section', { class: 'card recall-card' },
    el('h2', {}, '🧠 今日のおさらい'),
    el('p', { class: 'small' }, count
      ? `おさらい待ちが${count}問。思い出せた問題は、次は3日後・1週間後…と間をあけて出るでやんす。`
      : '今日のおさらいは終わり！次の問題は、忘れかけたころに出てくるでやんす。'),
    count ? el('button', { class: 'btn primary wide', onclick: () => start(questions, null, 'recall') }, `おさらいする（${Math.min(count, RECALL_SIZE)}問）`) : null);
}

function startReview() {
  const all = LESSONS.flatMap((l) => l.questions);
  start(shuffle(all.filter((q) => progress.mistakes.includes(q.id))).slice(0, 10), null);
}

function start(questions, lessonId, mode = lessonId ? 'lesson' : 'review') {
  if (!introsLoaded) { afterIntros(() => start(questions, lessonId, mode)); return; }
  session = {
    lessonId, mode, queue: [...questions], total: questions.length, solved: 0, hearts: MAX_HEARTS,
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
    : el('span', { class: 'pill' }, s.mode === 'recall' ? 'おさらい' : s.mode === 'exam' ? '卒業テスト' : '復習');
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
  // 答えたあとで、問題文の言葉もタップできるようにする（先に意味が見えると答えがわかってしまうため）
  s.seen = new Set();
  s.speaker.lastElementChild.replaceChildren(...rich(q.q, s.seen));

  const correct = q.type === 'ox' ? (q.answer ? '○' : '×')
    : q.type === 'choice' ? q.options[q.answer]
    : q.type === 'input' ? `${q.answer.toLocaleString('ja-JP')}${q.unit}` : null;
  const next = el('button', { class: `btn wide ${ok ? 'ok' : 'ng'}`, onclick: () => {
    if (s.hearts <= 0) failed();
    else if (s.queue.length === 0) complete();
    else ask();
  } }, 'つづける');
  s.footer.className = `lesson-foot sheet ${ok ? 'right' : 'bad'}`;
  s.footer.replaceChildren(...[
    el('div', { class: 'sheet-head', role: 'status' },
      el('span', { class: 'sheet-icon', 'aria-hidden': 'true' }, ok ? '✔' : '✖'),
      el('strong', {}, ok ? pick(PRAISE) : pick(CHEER)),
      ok && s.combo >= 3 ? el('span', { class: 'combo' }, `🔥 ${s.combo}連続正解`) : null),
    !ok && correct ? el('p', { class: 'answer' }, '正解：', el('b', {}, correct)) : null,
    el('p', {}, ...rich(q.explain, s.seen)),
    helpPanel(q),
    next].filter(Boolean));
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
  if (s.mode === 'exam') { examComplete(); return; }
  const perfect = s.wrong.size === 0;
  const xp = s.total * 2 + (perfect ? 5 : 0);
  // 復習では一度で正解できた問題を苦手リストから外す
  const fixed = s.lessonId ? [] : [...s.ids].filter((id) => !s.wrong.has(id));
  const streakBefore = currentStreak(progress);
  const goalBefore = todayXp(progress) >= DAILY_GOAL;
  const { earned, rankUp } = commit(finishSession(progress, {
    lessonId: s.lessonId, xp, wrong: [...s.wrong], fixed, correct: s.firstTry, perfect, reviewed: s.lessonId ? 0 : s.total, asked: [...s.ids], recall: s.mode === 'recall',
  }));
  const streak = currentStreak(progress);
  const secs = Math.round((Date.now() - s.started) / 1000);
  const xpEl = el('b', {}, '+0');
  const title = s.mode === 'recall' ? 'おさらいおわり！' : !s.lessonId ? '復習おわり！' : perfect ? 'ノーミスでクリア！' : 'レッスンクリア！';
  show(
    el('section', { class: 'result' },
      mascot('wow', 'jump'),
      el('h1', {}, title),
      el('div', { class: 'stats-row' },
        stat('獲得XP', xpEl, '--gold-text'),
        stat('正答率', el('b', {}, `${Math.round((s.firstTry / s.total) * 100)}%`), '--ok-text'),
        stat('タイム', el('b', {}, `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}`), '--accent-text')),
      streak > streakBefore ? el('div', { class: 'streak-card' }, el('span', { class: 'flame', 'aria-hidden': 'true' }, '🔥'), `${streak}日連続！`) : null,
      !goalBefore && todayXp(progress) >= DAILY_GOAL ? el('div', { class: 'streak-card goal-card' }, el('span', { class: 'flame', 'aria-hidden': 'true' }, '🎯'), '今日の目標達成！') : null,
      recapCard(s),
      rewards(earned, rankUp),
      remindOffer()),
    footer(el('button', { class: 'btn primary wide', onclick: home }, 'つづける')));
  play('complete');
  confetti();
  countUp(xpEl, xp);
}

// 「今日覚えたこと」：説明ページの見出しをふり返る。まちがえた問題に関係するページには印
function recapCard(s) {
  const lesson = s.lessonId && LESSONS.find((l) => l.id === s.lessonId);
  if (!lesson?.intro) return null;
  const weak = new Set([...s.wrong].map((id) => {
    const q = lesson.questions.find((x) => x.id === id);
    return q && bestPage(lesson.intro, [q.q, q.explain, ...(q.options ?? []), ...(q.pairs ?? []).flat()].join(' '));
  }).filter((i) => i != null));
  return el('section', { class: 'card recap' },
    el('h2', {}, '📝 今日覚えたこと'),
    el('ol', {}, ...lesson.intro.map((p, i) => el('li', { class: weak.has(i) ? 'weak' : '' },
      el('button', { class: 'recap-item', onclick: () => { play('tap'); showIntro(lesson, i); } }, p.title),
      weak.has(i) ? el('small', {}, 'もう一度読むとよい所') : null))),
    el('p', { class: 'small' }, 'タップすると、そのページを読み直せるでやんす。'));
}

function failed() {
  const s = session;
  const lesson = LESSONS.find((l) => l.id === s.lessonId);
  commit({ ...progress, mistakes: [...new Set([...progress.mistakes, ...s.wrong])] });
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

const LESSON_OF = new Map(LESSONS.flatMap((l) => l.questions.map((q) => [q.id, l])));

// 解説の下で、そのレッスンの図解ページを開きなおす（いちばん関係の深いページから）
function pageViewer(lesson, about, term) {
  const pages = lesson.intro;
  const titled = term ? pages.findIndex((p) => p.title.includes(term)) : -1;
  let i = titled >= 0 ? titled : bestPage(pages, about);
  const box = el('div', { class: 'mini-intro' });
  const draw = () => {
    const p = pages[i];
    box.replaceChildren(...[
      el('p', { class: 'small' }, `「${lesson.title}」の説明 ${i + 1}/${pages.length}`),
      el('h3', {}, p.title),
      p.fig ? html(renderFig(p.fig, p.title) ?? '<span></span>') : null,
      ...p.text.map((t) => el('p', {}, t)),
      p.ex ? el('div', { class: 'example' }, ...p.ex.split('\n').map((t) => el('p', {}, t))) : null,
      el('div', { class: 'mini-nav' },
        el('button', { class: 'help', disabled: i === 0, onclick: () => { i--; play('tap'); draw(); } }, '◀ まえ'),
        el('button', { class: 'help', disabled: i === pages.length - 1, onclick: () => { i++; play('tap'); draw(); } }, 'つぎ ▶'))].filter(Boolean));
  };
  draw();
  return box;
}

function helpPanel(q) {
  const help = helpFor(q);
  const lesson = LESSON_OF.get(q.id);
  if (!help && !lesson?.intro) return null;
  const out = el('div', { class: 'help-out', 'aria-live': 'polite' });
  const likeView = () => [hobbyChips(() => out.replaceChildren(...likeView())), el('p', {}, help.like[hobby])];

  const views = [
    lesson?.intro && ['📖 図で見なおす', () => [pageViewer(lesson, [q.q, q.explain, ...(q.options ?? []), ...(q.pairs ?? []).flat()].join(' '))]],
    help && ['💡 もっと簡単に', () => [el('p', {}, help.easy)]],
    help && ['🔄 別の例えで', likeView],
    help?.chart && ['📊 チャートで見る', () => [lineChart(help.chart), el('p', {}, help.chart.caption),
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

function lineChart({ points, marks = [], lines = [], caption }) {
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
  add('rect', { x: 18, width: 24, y: 100 - Math.max(open, close), height: Math.max(Math.abs(close - open), 1), fill: up ? 'var(--candle-up)' : 'var(--candle-down)', stroke: 'currentColor', 'stroke-width': 2 });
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

// 最初の画面を出してから、丸ゴシックの文字を読み込む（届くまでは端末の文字で表示）
const loadFont = () => document.head.append(el('link', { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@500;700;800&display=swap' }));
introsReady.then(() => (window.requestIdleCallback ?? setTimeout)(loadFont));

// Androidアプリ: 戻るボタンでホームへ。ホームの「学ぶ」でもう一度押すと閉じる
const nativeApp = window.Capacitor?.Plugins?.App;
nativeApp?.addListener('backButton', () => {
  const overlay = app.querySelector('.overlay');
  const close = app.querySelector('.lesson-top .icon-btn'); // レッスン中は「やめますか？」を出す
  if (overlay) overlay.remove();
  else if (close) close.click();
  else if (!app.querySelector('.tabbar')) home();
  else if (tab !== 'learn') { tab = 'learn'; home(); }
  else nativeApp.exitApp();
});

syncReminders();
nativeApp?.addListener('resume', syncReminders); // 日付が変わってから開いたときも予定を入れ直す

if ('serviceWorker' in navigator && !window.Capacitor?.isNativePlatform?.()) {
  navigator.serviceWorker.register('sw.js').catch(() => { /* 使えない環境では通常のWebページとして動く */ });
}


// ---------- 本番に向けた道具：ロット計算機・デモ取引ミッション・卒業テスト ----------
function toolsCard() {
  const done = MISSIONS.filter((m) => progress.missions[m.id]).length;
  const row = (icon, title, sub, onclick) => el('button', { class: 'tool-row', onclick: () => { play('tap'); onclick(); } },
    el('span', { class: 'tool-icon', 'aria-hidden': 'true' }, icon),
    el('span', {}, el('b', {}, title), el('small', {}, sub)),
    el('span', { class: 'tool-go', 'aria-hidden': 'true' }, '›'));
  return el('section', { class: 'card tools' },
    el('div', { class: 'card-head' }, el('strong', {}, '本番に向けた道具')),
    row('🧮', 'ロット計算機', '損切りの幅から「何通貨まで持っていいか」を計算', lotView),
    row('📱', 'デモ取引ミッション', `本物のアプリのデモ口座でやってみる（${done}/${MISSIONS.length}）`, missionsView),
    row('🎓', '卒業テスト', progress.exam.tries ? `最高${progress.exam.best}点${progress.exam.passed ? '・合格ずみ' : ''}（${EXAM_PASS}点で合格）` : `全ユニットから${UNITS.length * 2}問（${EXAM_PASS}点で合格）`, examIntro));
}

const back = () => { tab = 'sim'; home(); };
const subPage = (title, ...children) => show(
  el('header', { class: 'sub-head' },
    el('button', { class: 'btn ghost back', 'aria-label': '実戦道場にもどる', onclick: back }, '‹ もどる'),
    el('h1', { class: 'page-title' }, title)),
  ...children);

// --- ロット計算機 ---
const LOT_KEY = 'pips-dojo-lot';
const PAIRS = [
  ['usdjpy', 'ドル円', 'jpy', 150], ['eurjpy', 'ユーロ円', 'jpy', 160], ['gbpjpy', 'ポンド円', 'jpy', 190], ['eurusd', 'ユーロドル', 'usd', 1.08],
];
function lotView() {
  const saved = (() => { try { return JSON.parse(storage.get(LOT_KEY) ?? '{}') ?? {}; } catch { return {}; } })();
  const st = { balance: 100000, riskPct: 2, stopPips: 20, pair: 'usdjpy', rate: 150, usdjpy: 150, ...saved };
  const num = (label, key, unit, opts = {}) => {
    const input = el('input', { type: 'number', inputmode: 'decimal', min: '0', step: opts.step ?? 'any', value: String(st[key]), 'aria-label': label,
      oninput: () => { st[key] = Number(input.value); draw(); } });
    return el('label', { class: 'lot-field' }, el('span', {}, label, opts.hint ? el('small', {}, opts.hint) : null), el('span', { class: 'lot-input' }, input, el('b', {}, unit)));
  };
  const result = el('div', { class: 'lot-result', 'aria-live': 'polite' });
  const rateBox = el('div', {});
  const pairOf = () => PAIRS.find((x) => x[0] === st.pair);
  const drawRate = () => {
    const [, name, quote] = pairOf();
    rateBox.replaceChildren(...[num(`今の${name}の値段`, 'rate', quote === 'jpy' ? '円' : 'ドル', { hint: '必要な証拠金の計算に使う。だいたいでOK' }),
      quote === 'usd' ? num('今のドル円の値段', 'usdjpy', '円', { hint: 'ドルの損益を円になおすのに使う' }) : null].filter(Boolean));
  };
  const draw = () => {
    storage.set(LOT_KEY, JSON.stringify(st));
    const [, name, quote] = pairOf();
    const r = lotSize({ ...st, quote });
    if (!r) { result.replaceChildren(el('p', { class: 'small' }, '数字を入れてね。')); return; }
    if (r.tooSmall) {
      result.replaceChildren(el('p', { class: 'lot-big ng' }, '最小単位でも多すぎ'),
        el('p', {}, `この条件では、最小の${MIN_UNIT.toLocaleString('ja-JP')}通貨でも1回の損が${r.riskYen.toLocaleString('ja-JP')}円を超えるでやんす。`),
        el('p', { class: 'small' }, '損切りの幅をせまくできる場面を待つか、見送るのが正解でやんす。'));
      return;
    }
    result.replaceChildren(...[
      el('p', { class: 'small' }, `${name}で持っていいのは`),
      el('p', { class: 'lot-big' }, `${r.units.toLocaleString('ja-JP')}通貨まで`),
      el('ul', { class: 'lot-list' },
        el('li', {}, '損切りにかかったときの損', el('b', {}, `約${r.lossYen.toLocaleString('ja-JP')}円`)),
        el('li', {}, '1pip動いたときの損益', el('b', {}, `約${r.perPipYen.toLocaleString('ja-JP')}円`)),
        el('li', {}, '必要な証拠金（25倍のとき）', el('b', {}, `約${r.marginYen.toLocaleString('ja-JP')}円`)),
        el('li', {}, '実際のレバレッジ', el('b', {}, `約${r.leverage}倍`))),
      r.leverage > 10 ? el('p', { class: 'small warn' }, '⚠️ 資金にくらべて大きな取引（10倍こえ）でやんす。損切りがせまいほど量は大きくなるので、急な値動きで損切りの値段より不利に決済されると、予定より大きく負けるでやんす。慣れるまでは、これより少ない量でも大丈夫でやんす。') : null].filter(Boolean));
  };
  const howCalc = el('details', { class: 'card howto' },
    el('summary', {}, 'どうやって計算しているの？'),
    el('ol', {},
      el('li', {}, '「1回で負けてもいい額」＝ 資金 × 割合。10万円の2%なら2,000円でやんす。'),
      el('li', {}, '「1通貨あたりの損」＝ 損切りまでの幅。ドル円の20pipは0.20円でやんす。'),
      el('li', {}, '2,000円 ÷ 0.20円 ＝ 10,000通貨。これより多く持つと、損切りにかかったとき2%を超えて負けるでやんす。'),
      el('li', {}, `会社の最小単位（多くは${MIN_UNIT.toLocaleString('ja-JP')}通貨）に合わせて、切り捨てているでやんす。`)));
  drawRate(); draw();
  subPage('🧮 ロット計算機',
    speaker('normal', '量は気分で決めずに、「負けてもいい額」から逆算するでやんす。損切りの位置を先に決めてから使ってね。'),
    el('section', { class: 'card lot' },
      seg('通貨ペア', PAIRS.map(([v, n]) => [v, n]), st.pair, (v) => { st.pair = v; st.rate = pairOf()[3]; drawRate(); draw(); }),
      num('口座のお金（資金）', 'balance', '円', { step: '10000' }),
      seg('1回で負けてもいい割合', [[1, '1%'], [2, '2%'], [3, '3%']], st.riskPct, (v) => { st.riskPct = v; draw(); }, 'はじめは1〜2%がおすすめ'),
      num('損切りまでの幅', 'stopPips', 'pip', { step: '1', hint: '入る値段から損切りの値段までの距離' }),
      rateBox),
    result, howCalc,
    el('p', { class: 'note' }, '計算の目安です。実際の最小単位・証拠金・レートは、お使いの会社の画面で確かめてください。急な値動きでは、損切りの値段より不利な値段で決済されることもあります。'));
}

// --- デモ取引ミッション ---
function missionsView() {
  const done = MISSIONS.filter((m) => progress.missions[m.id]).length;
  subPage('📱 デモ取引ミッション',
    speaker(done === MISSIONS.length ? 'wow' : 'normal', done === MISSIONS.length ? '全部クリア！ 本物のアプリの操作は、もう指が覚えているでやんす。' : 'アプリで習ったことを、本物の取引アプリの「デモ口座」でやってみるでやんす。お金は使わないから、何回まちがえても大丈夫でやんす！'),
    el('div', { class: 'qbar', role: 'progressbar', 'aria-label': 'クリアしたミッション', 'aria-valuemin': '0', 'aria-valuemax': String(MISSIONS.length), 'aria-valuenow': String(done) },
      el('i', { style: `width:${(done / MISSIONS.length) * 100}%` })),
    el('p', { class: 'small center' }, `${done}/${MISSIONS.length} クリア・はじめてのクリアで +${MISSION_XP}XP`),
    el('ol', { class: 'missions' }, ...MISSIONS.map((m) => missionItem(m))),
    el('p', { class: 'note' }, '画面の名前や場所は、アプリやその更新によってちがうことがあります。見つからないときは、お使いの会社の公式マニュアルで確かめてください。デモ口座の結果は、本番の結果を約束するものではありません。'));
}

function missionItem(m) {
  const ok = !!progress.missions[m.id];
  const lesson = LESSONS.find((l) => l.id === m.lesson);
  return el('li', { class: `card mission ${ok ? 'done' : ''}` },
    el('details', {},
      el('summary', {}, el('span', { class: 'tool-icon', 'aria-hidden': 'true' }, ok ? '✅' : m.icon), el('b', {}, m.title)),
      el('p', {}, el('strong', {}, 'やること：'), m.goal),
      el('ol', { class: 'mission-steps' }, ...m.steps.map((t) => el('li', {}, t))),
      el('p', { class: 'small' }, '💡 ', m.why),
      el('div', { class: 'mission-btns' },
        lesson ? el('button', { class: 'btn ghost', onclick: () => { play('tap'); lessonSheet(lesson, progress.done.includes(lesson.id)); } }, `📖 「${lesson.title}」を復習`) : null,
        m.id === 'm-calc' ? el('button', { class: 'btn ghost', onclick: lotView }, '🧮 ロット計算機を開く') : null,
        el('button', { class: `btn ${ok ? 'ghost' : 'primary'}`, onclick: () => {
          const had = progress.xp;
          const { earned, rankUp } = commit(toggleMission(progress, m.id, MISSION_XP));
          play(ok ? 'tap' : 'correct');
          if (!ok) toast(progress.xp > had ? `ミッションクリア！ +${MISSION_XP}XP` : 'ミッションクリア！');
          if (earned.length || rankUp) toast(`${earned.map((b) => `${b.icon}${b.name}`).join('・')}${rankUp ? ` ${rankUp.name}に昇段！` : ''}`);
          missionsView();
          const again = app.querySelectorAll('.mission details')[MISSIONS.indexOf(m)];
          again?.scrollIntoView({ block: 'center' });
        } }, ok ? 'クリアを取り消す' : 'できた！'))));
}

// --- 卒業テスト ---
function examIntro() {
  const cleared = progress.done.length;
  subPage('🎓 卒業テスト',
    speaker('normal', `全部のユニットから${UNITS.length * 2}問、まんべんなく出るでやんす。${EXAM_PASS}点以上で合格！ 本番前の「わかっているか」の確認に使ってね。`),
    el('section', { class: 'card' },
      el('ul', { class: 'lot-list' },
        el('li', {}, '問題の数', el('b', {}, `${UNITS.length * 2}問`)),
        el('li', {}, '合格ライン', el('b', {}, `${EXAM_PASS}点`)),
        el('li', {}, 'ハート', el('b', {}, 'なし（最後まで解ける）')),
        el('li', {}, 'これまでの最高点', el('b', {}, progress.exam.tries ? `${progress.exam.best}点` : 'まだ'))),
      el('p', { class: 'small' }, '点数は「1回目で正解したか」で決まるでやんす。まちがえた問題は、最後にもう一度出るでやんす。')),
    cleared < LESSONS.length * 0.8 ? el('p', { class: 'small warn' }, `まだクリアしていないレッスンからも出るでやんす（クリア ${cleared}/${LESSONS.length}）。腕だめしにどうぞ！`) : null,
    el('button', { class: 'btn primary wide', onclick: () => start(pickExam(UNITS), null, 'exam') }, 'テストを始める'));
}

function examComplete() {
  const s = session;
  const r = examResult(UNITS, [...s.ids], [...s.wrong]);
  const { earned, rankUp } = commit(recordExam({ ...progress, mistakes: [...new Set([...progress.mistakes, ...s.wrong])] }, r.score, r.passed));
  show(
    el('section', { class: 'result' },
      mascot(r.passed ? 'wow' : 'normal', r.passed ? 'jump' : ''),
      el('h1', {}, r.passed ? '卒業テスト合格！' : 'もう少しでやんす'),
      el('div', { class: 'stats-row' },
        stat('点数', el('b', {}, `${r.score}点`), r.passed ? '--ok-text' : '--ng-text'),
        stat('合格ライン', el('b', {}, `${EXAM_PASS}点`), '--accent-text'),
        stat('最高点', el('b', {}, `${progress.exam.best}点`), '--gold-text')),
      r.passed
        ? el('p', { class: 'lead' }, '基本はしっかり身についているでやんす！ 次は「本番前チェックリスト」と「デモ取引ミッション」で、手を動かす練習でやんす。合格しても、もうかることが約束されたわけではないので、小さく始めるでやんす。')
        : el('p', { class: 'lead' }, 'まちがえた問題は「復習」にたまっているでやんす。下のレッスンを読み直してから、もう一度ちょうせんしてね。'),
      r.weak.length ? el('section', { class: 'card recap' },
        el('h2', {}, '📖 読み直すとよいレッスン'),
        el('ul', {}, ...r.weak.flatMap((u) => u.lessons.map((l) => el('li', {},
          el('button', { class: 'recap-item', onclick: () => { play('tap'); lessonSheet(l, progress.done.includes(l.id)); } }, l.title), el('small', {}, u.title)))))) : null,
      rewards(earned, rankUp)),
    footer(el('button', { class: 'btn primary wide', onclick: back }, 'つづける')));
  play('complete');
  if (r.passed) confetti();
}
