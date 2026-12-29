// 画面に依存しない進捗ロジック
export const MAX_HEARTS = 5;
export const DAILY_GOAL = 30;
export const QUEST_BONUS = 15;

export const newProgress = () => ({
  xp: 0, streak: 0, lastDay: null, todayXp: 0, done: [], mistakes: [],
  stats: { perfect: 0, correct: 0, reviewed: 0, maxStreak: 0, trades: 0, ruleTrades: 0 },
  daily: { day: null, perfect: 0, trades: 0, claimed: false, recalled: 0 },
  sim: { balance: 100000, history: [] },
  checklist: {},
  badges: [],
  missions: {}, // デモ取引ミッションのID → クリアした日
  exam: { best: 0, tries: 0, passed: false }, // 卒業テスト
  recall: {}, // 問題ID → { box: 何回続けて思い出せたか, next: 次におさらいする日 }
});

// 古い保存データにも新しい項目を足して読み込む
export function upgrade(saved) {
  const base = newProgress();
  const p = { ...base, ...saved };
  p.stats = { ...base.stats, ...saved?.stats };
  p.daily = { ...base.daily, ...saved?.daily };
  p.recall = { ...saved?.recall };
  p.missions = { ...saved?.missions };
  p.exam = { ...base.exam, ...saved?.exam };
  p.sim = { ...base.sim, ...saved?.sim };
  p.checklist = { ...saved?.checklist };
  p.badges = [...(saved?.badges ?? [])];
  if (!saved?.stats && p.streak) p.stats.maxStreak = p.streak;
  return p;
}

export function dayKey(date = new Date()) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${p(date.getMonth() + 1)}-${p(date.getDate())}`;
}

function dayBefore(date) {
  const d = new Date(date);
  d.setDate(d.getDate() - 1);
  return dayKey(d);
}

// 表示用: 昨日も今日も学習していなければ連続記録は0
export function currentStreak(progress, now = new Date()) {
  return progress.lastDay === dayKey(now) || progress.lastDay === dayBefore(now) ? progress.streak : 0;
}

export function todayXp(progress, now = new Date()) {
  return progress.lastDay === dayKey(now) ? progress.todayXp : 0;
}

const today = (progress, now) => (progress.daily.day === dayKey(now) ? progress.daily : { day: dayKey(now), perfect: 0, trades: 0, claimed: false, recalled: 0 });

// XPを足して、連続日数を更新する(レッスン・復習・模擬トレード・ごほうび共通)
function addXp(progress, xp, now) {
  const day = dayKey(now);
  const streak = progress.lastDay === day ? progress.streak : currentStreak(progress, now) + 1;
  return {
    ...progress,
    xp: progress.xp + xp,
    streak,
    lastDay: day,
    todayXp: todayXp(progress, now) + xp,
    stats: { ...progress.stats, maxStreak: Math.max(progress.stats.maxStreak, streak) },
  };
}

export function finishSession(progress, { lessonId = null, xp, wrong = [], fixed = [], correct = 0, perfect = false, reviewed = 0, asked = [], recall = false }, now = new Date()) {
  const p = scheduleRecall(addXp(upgrade(progress), xp, now), { asked, wrong }, now);
  const mistakes = new Set(p.mistakes.filter((id) => !fixed.includes(id)));
  wrong.forEach((id) => mistakes.add(id));
  const daily = today(p, now);
  return {
    ...p,
    done: lessonId && !p.done.includes(lessonId) ? [...p.done, lessonId] : p.done,
    mistakes: [...mistakes],
    stats: {
      ...p.stats,
      correct: p.stats.correct + correct,
      perfect: p.stats.perfect + (perfect && lessonId ? 1 : 0),
      reviewed: p.stats.reviewed + reviewed,
    },
    daily: { ...daily, perfect: daily.perfect + (perfect && lessonId ? 1 : 0), recalled: (daily.recalled ?? 0) + (recall ? 1 : 0) },
  };
}

export function recordTrade(progress, { pnl, score, xp }, now = new Date()) {
  const p = addXp(upgrade(progress), xp, now);
  const daily = today(p, now);
  const kept = score >= RULE_SCORE;
  return {
    ...p,
    stats: { ...p.stats, trades: p.stats.trades + 1, ruleTrades: p.stats.ruleTrades + (kept ? 1 : 0) },
    daily: { ...daily, trades: daily.trades + 1 },
    sim: { balance: p.sim.balance + pnl, history: [{ day: dayKey(now), pnl, score }, ...p.sim.history].slice(0, 50) },
  };
}

export const resetSim = (progress) => ({ ...progress, sim: { balance: 100000, history: [] } });

export function isUnlocked(lessons, progress, index) {
  return index === 0 || progress.done.includes(lessons[index - 1].id) || progress.done.includes(lessons[index].id);
}

// 全角数字・カンマ・空白を許容して数値にする
export function parseNumber(text) {
  const s = String(text).normalize('NFKC').replace(/[,\s]/g, '');
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}

// ---------- 段位 ----------
export const RANKS = [
  ['見習い', 0, '#B8AE9C'], ['白帯', 100, '#E9E4DA'], ['黄帯', 300, '#F5C518'], ['橙帯', 600, '#F28C28'],
  ['緑帯', 1000, '#2FA84F'], ['青帯', 1500, '#2A74D6'], ['紫帯', 2100, '#7B4FD6'], ['茶帯', 2800, '#8B5A2B'], ['黒帯', 3600, '#222222'],
];

export function rankFor(xp) {
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1][1]) i++;
  const [name, min, color] = RANKS[i];
  const next = RANKS[i + 1] ?? null;
  return { index: i, name, min, color, next: next && { name: next[0], min: next[1] } };
}

// ---------- 今日のクエスト ----------
export function dailyQuests(progress, now = new Date()) {
  const d = today(upgrade(progress), now);
  return [
    { id: 'xp', icon: '⭐', label: `XPを${DAILY_GOAL}ためる`, value: todayXp(progress, now), goal: DAILY_GOAL },
    { id: 'perfect', icon: '🎯', label: 'ノーミスで1レッスン', value: d.perfect, goal: 1 },
    { id: 'trade', icon: '🥋', label: '模擬トレードを1回', value: d.trades, goal: 1 },
  ].map((q) => ({ ...q, done: q.value >= q.goal }));
}

export const questsClaimed = (progress, now = new Date()) => today(upgrade(progress), now).claimed;

export function claimQuests(progress, now = new Date()) {
  if (!dailyQuests(progress, now).every((q) => q.done) || questsClaimed(progress, now)) return progress;
  const p = addXp(upgrade(progress), QUEST_BONUS, now);
  return { ...p, daily: { ...today(p, now), claimed: true } };
}

// ---------- 模擬トレードの規律 ----------
export const RULE_SCORE = 80;

// ---------- バッジ ----------
export const BADGES = [
  ['first', '🐣', 'はじめの一歩', 'レッスンを1つクリア', (p) => p.done.length >= 1],
  ['streak3', '🔥', '三日坊主卒業', '3日連続で学習', (p) => p.stats.maxStreak >= 3],
  ['streak7', '📅', '1週間つづいた', '7日連続で学習', (p) => p.stats.maxStreak >= 7],
  ['streak30', '🏮', '習慣の達人', '30日連続で学習', (p) => p.stats.maxStreak >= 30],
  ['perfect5', '🎯', 'ノーミス5回', 'ノーミスでレッスンを5回クリア', (p) => p.stats.perfect >= 5],
  ['perfect20', '💎', 'ノーミス20回', 'ノーミスでレッスンを20回クリア', (p) => p.stats.perfect >= 20],
  ['correct100', '📚', '100問正解', '一度で正解した問題が100問', (p) => p.stats.correct >= 100],
  ['correct500', '🏯', '500問正解', '一度で正解した問題が500問', (p) => p.stats.correct >= 500],
  ['review50', '🔁', '復習の鬼', '苦手な問題を50問復習', (p) => p.stats.reviewed >= 50],
  ['half', '⛰️', '折り返し地点', 'レッスンの半分をクリア', (p, c) => p.done.length >= Math.ceil(c.lessons / 2)],
  ['all', '👑', '全レッスン制覇', 'すべてのレッスンをクリア', (p, c) => p.done.length >= c.lessons],
  ['trade1', '📈', '初トレード', '模擬トレードを1回', (p) => p.stats.trades >= 1],
  ['rule10', '🛡️', '規律の人', 'ルールを守った模擬トレード10回', (p) => p.stats.ruleTrades >= 10],
  ['rule30', '⚔️', '実戦の準備', 'ルールを守った模擬トレード30回', (p) => p.stats.ruleTrades >= 30],
  ['black', '🥋', '黒帯', '段位が黒帯になる', (p) => p.xp >= RANKS.at(-1)[1]],
  ['mission', '📱', 'デモの達人', 'デモ取引ミッションをすべてクリア', (p, c) => Object.keys(p.missions ?? {}).length >= (c.missions ?? Infinity)],
  ['grad', '🎓', '卒業', '卒業テストに合格', (p) => p.exam?.passed],
].map(([id, icon, name, desc, test]) => ({ id, icon, name, desc, test }));

// まだ持っていないバッジのうち、条件を満たしたものを付ける
export function awardBadges(progress, context) {
  const p = upgrade(progress);
  const earned = BADGES.filter((b) => !p.badges.includes(b.id) && b.test(p, context));
  return { progress: earned.length ? { ...p, badges: [...p.badges, ...earned.map((b) => b.id)] } : p, earned };
}

// 問題文・解説と、いちばん言葉が重なる説明ページの番号（2文字のかたまりで比べる）
const bigrams = (text) => {
  const s = String(text).replace(/[\s、。！？「」（）()・:：,.]/g, '');
  const out = new Set();
  for (let i = 0; i < s.length - 1; i++) out.add(s.slice(i, i + 2));
  return out;
};
export function bestPage(pages, text) {
  const want = bigrams(text);
  let best = 0;
  let bestScore = -1;
  pages.forEach((p, i) => {
    const have = bigrams([p.title, ...p.text, p.ex ?? ''].join(''));
    let score = 0;
    want.forEach((b) => { if (have.has(b)) score++; });
    score /= Math.sqrt(have.size || 1);
    if (score > bestScore) { bestScore = score; best = i; }
  });
  return best;
}

// ---------- おさらい（間隔をあけて思い出す） ----------
// 思い出せたら次は 1→3→7→14→30日後、思い出せなかったら翌日にもう一度
export const RECALL_GAPS = [1, 3, 7, 14, 30];
export const RECALL_SIZE = 5;

function addDays(now, n) {
  const d = new Date(now);
  d.setDate(d.getDate() + n);
  return dayKey(d);
}

export function scheduleRecall(progress, { asked = [], wrong = [] }, now = new Date()) {
  const recall = { ...progress.recall };
  const missed = new Set(wrong);
  for (const id of asked) {
    const box = missed.has(id) ? 0 : Math.min((recall[id]?.box ?? -1) + 1, RECALL_GAPS.length - 1);
    recall[id] = { box, next: addDays(now, RECALL_GAPS[box]) };
  }
  return { ...progress, recall };
}

// 今日おさらいする問題（予定日が古い順）。記録のないクリア済みレッスンの問題も対象
export function dueRecall(progress, lessons, now = new Date(), size = RECALL_SIZE) {
  const today = dayKey(now);
  const due = [];
  for (const l of lessons) {
    if (!progress.done.includes(l.id)) continue;
    for (const q of l.questions) {
      const r = progress.recall?.[q.id];
      if (!r || r.next <= today) due.push([r?.next ?? '', q]);
    }
  }
  due.sort((a, b) => a[0].localeCompare(b[0]));
  return { count: due.length, questions: due.slice(0, size).map(([, q]) => q) };
}

// 今日のおさらいを1回やったか（ホームのお知らせを消すため）
export const recalledToday = (progress, now = new Date()) => (today(upgrade(progress), now).recalled ?? 0) > 0;

// ---------- 進み具合のバックアップ（機種変更やデータ消去にそなえて、文字のコードにする） ----------
const CODE_HEAD = 'PIPS1-';
const toB64 = (text) => btoa(String.fromCharCode(...new TextEncoder().encode(text)));
const fromB64 = (b64) => new TextDecoder().decode(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)));

export function exportCode(progress) {
  return CODE_HEAD + toB64(JSON.stringify(upgrade(progress)));
}

// コードがこわれていたら null（今の進み具合は変えない）
export function importCode(code) {
  const body = String(code).replace(/\s+/g, '');
  if (!body.startsWith(CODE_HEAD)) return null;
  try {
    const data = JSON.parse(fromB64(body.slice(CODE_HEAD.length)));
    if (!data || typeof data !== 'object' || !Array.isArray(data.done) || typeof data.xp !== 'number') return null;
    return upgrade(data);
  } catch {
    return null;
  }
}

// デモ取引ミッションをクリア（1回だけXPがもらえる）。もう一度押すと取り消し（XPはそのまま）
export function toggleMission(progress, id, xp, now = new Date()) {
  const p = upgrade(progress);
  if (p.missions[id]) {
    const { [id]: _, ...rest } = p.missions;
    return { ...p, missions: rest };
  }
  const first = !p.missionXp?.includes(id);
  const next = first ? addXp(p, xp, now) : p;
  return { ...next, missions: { ...p.missions, [id]: dayKey(now) }, missionXp: [...(p.missionXp ?? []), ...(first ? [id] : [])] };
}

// 卒業テストの結果を記録
export function recordExam(progress, score, passed) {
  const p = upgrade(progress);
  return { ...p, exam: { best: Math.max(p.exam.best, score), tries: p.exam.tries + 1, passed: p.exam.passed || passed } };
}
