// 画面に依存しない進捗ロジック
export const MAX_HEARTS = 5;
export const DAILY_GOAL = 30;

export const newProgress = () => ({ xp: 0, streak: 0, lastDay: null, todayXp: 0, done: [], mistakes: [] });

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

export function finishSession(progress, { lessonId = null, xp, wrong = [], fixed = [] }, now = new Date()) {
  const today = dayKey(now);
  const streak = progress.lastDay === today ? progress.streak : currentStreak(progress, now) + 1;
  const mistakes = new Set(progress.mistakes.filter((id) => !fixed.includes(id)));
  wrong.forEach((id) => mistakes.add(id));
  return {
    xp: progress.xp + xp,
    streak,
    lastDay: today,
    todayXp: todayXp(progress, now) + xp,
    done: lessonId && !progress.done.includes(lessonId) ? [...progress.done, lessonId] : progress.done,
    mistakes: [...mistakes],
  };
}

export function isUnlocked(lessons, progress, index) {
  return index === 0 || progress.done.includes(lessons[index - 1].id) || progress.done.includes(lessons[index].id);
}

// 全角数字・カンマ・空白を許容して数値にする
export function parseNumber(text) {
  const s = String(text).normalize('NFKC').replace(/[,\s]/g, '');
  return /^-?\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}
