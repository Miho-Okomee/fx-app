// 本番に向けた道具：ロット計算機・卒業テスト（画面に依存しない計算だけ）

// ---------- ロット計算機 ----------
// 「1回で負けてもいい額」と「損切りまでの幅」から、持ってよい通貨の数を逆算する
export const MIN_UNIT = 1000; // 多くの会社の最小単位（会社によってちがう）
export const MAX_LEVERAGE = 25; // 日本の個人向けFXの上限

export function lotSize({ balance, riskPct, stopPips, quote = 'jpy', rate = 150, usdjpy = 150 }) {
  if (!(balance > 0) || !(riskPct > 0) || !(stopPips > 0) || !(rate > 0) || !(usdjpy > 0)) return null;
  const riskYen = Math.floor((balance * riskPct) / 100);
  // 1通貨・1pipで動く円の額。円のペアは0.01円、ドルのペア（EUR/USDなど）は0.0001ドル＝円になおす
  const pipYen = quote === 'jpy' ? 0.01 : 0.0001 * usdjpy;
  const raw = riskYen / (stopPips * pipYen);
  const units = Math.floor(raw / MIN_UNIT + 1e-9) * MIN_UNIT; // 小数の誤差（19999.999…）で1単位へらさない
  const priceYen = quote === 'jpy' ? rate : rate * usdjpy; // 1通貨が何円か
  const round = (v) => Math.round(v);
  return {
    riskYen,
    units,
    tooSmall: units < MIN_UNIT,
    lossYen: round(units * stopPips * pipYen),
    perPipYen: round(units * pipYen * 100) / 100,
    marginYen: Math.ceil((units * priceYen) / MAX_LEVERAGE),
    leverage: Math.round(((units * priceYen) / balance) * 10) / 10,
  };
}

// ---------- 卒業テスト ----------
export const EXAM_PER_UNIT = 2;
export const EXAM_PASS = 80;

const shuffle = (list, rand) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// 各ユニットから同じ数ずつ、まんべんなく選ぶ
export function pickExam(units, rand = Math.random, perUnit = EXAM_PER_UNIT) {
  return shuffle(units.flatMap((u) => shuffle(u.lessons.flatMap((l) => l.questions), rand).slice(0, perUnit)), rand);
}

// 点数と、まちがえた問題が多いユニット
export function examResult(units, askedIds, wrongIds) {
  const wrong = new Set(wrongIds);
  const score = askedIds.length ? Math.round(((askedIds.length - wrong.size) / askedIds.length) * 100) : 0;
  const weak = units.filter((u) => u.lessons.some((l) => l.questions.some((q) => wrong.has(q.id))))
    .map((u) => ({ title: u.title, lessons: u.lessons.filter((l) => l.questions.some((q) => wrong.has(q.id))) }));
  return { score, passed: score >= EXAM_PASS, weak };
}
