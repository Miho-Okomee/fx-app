// 毎日のお知らせ: 今日から先のお知らせ予定を作る(画面に依存しない)
export const REMIND_DAYS = 14;
export const REMIND_BASE_ID = 100;
export const DEFAULT_TIME = '20:00';

const MESSAGES = [
  'たぬ吉が道場で待っているでやんす。1日5分、1レッスンだけやるでやんす！',
  '今日のクエストがまだでやんす。ごほうびを取りにいくでやんす🎁',
  '損切りは先に決める。今日もひとつ、身につけるでやんす。',
  '模擬トレードで、ルールを守る練習を1回するでやんす🥋',
  '苦手な問題を復習すると、ぐっと強くなるでやんす🎯',
  'コツコツが一番の近道でやんす。今日の1レッスンにいくでやんす！',
  'ちょっとだけでも大丈夫でやんす。開いて1問だけ解くでやんす。',
];

export function parseTime(text) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(text ?? '');
  const h = m ? Number(m[1]) : 20;
  const min = m ? Number(m[2]) : 0;
  return h < 24 && min < 60 ? [h, min] : [20, 0];
}

// studiedToday なら今日の分は出さない。streak は今の連続日数
export function reminderPlan(now, time, { studiedToday = false, streak = 0 } = {}) {
  const [h, min] = parseTime(time);
  const plan = [];
  for (let d = 0; d < REMIND_DAYS; d++) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + d, h, min);
    if (at <= now || (d === 0 && studiedToday)) continue;
    // 連続記録がつながっている間(今日か明日の分)は、記録のことを伝える
    const keep = streak > 0 && (d === 0 || (d === 1 && studiedToday));
    plan.push({
      id: REMIND_BASE_ID + d,
      at,
      title: keep ? `🔥 ${streak}日連続がかかっているでやんす！` : 'Pips道場',
      body: keep ? '今日も1レッスンで連続記録をのばすでやんす！' : MESSAGES[(at.getDate() + d) % MESSAGES.length],
    });
  }
  return plan;
}
