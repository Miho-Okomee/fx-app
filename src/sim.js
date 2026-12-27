// 模擬トレード: 架空の値動きを作り、注文の結果と「ルールを守れたか」を判定する
export const SPREAD = 0.002; // 0.2銭
export const SHOWN = 40;
export const HIDDEN = 30;
export const PIP = 0.01;

// 同じ番号なら同じ値動きになる乱数
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const gauss = (r) => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());
const round3 = (v) => Math.round(v * 1000) / 1000;

export function makeCandles(seed, count = SHOWN + HIDDEN, start = 150) {
  const r = rng(seed);
  const candles = [];
  let price = start;
  let drift = (r() - 0.5) * 0.06;
  const shockAt = r() < 0.2 ? SHOWN + 3 + Math.floor(r() * (HIDDEN - 6)) : -1; // 急変が起きることもある
  for (let i = 0; i < count; i++) {
    if (i % 15 === 0) drift = (r() - 0.5) * 0.06;
    let open = price;
    if (i === shockAt) open = round3(price + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.4)); // 窓を空けて急に動く
    let high = open;
    let low = open;
    let p = open;
    for (let k = 0; k < 4; k++) {
      p += drift / 4 + gauss(r) * 0.035;
      high = Math.max(high, p);
      low = Math.min(low, p);
    }
    const close = round3(p);
    candles.push({ open: round3(open), high: round3(Math.max(high, close)), low: round3(Math.min(low, close)), close });
    price = close;
  }
  return candles;
}

export function sma(candles, n = 20) {
  return candles.map((_, i) => (i + 1 < n ? null : candles.slice(i + 1 - n, i + 1).reduce((s, c) => s + c.close, 0) / n));
}

// 表示中の20本移動平均の傾き(直近5本の変化, 円)
export function trendOf(candles) {
  const m = sma(candles);
  const last = m.at(-1);
  const before = m.at(-6);
  return last == null || before == null ? 0 : last - before;
}

export const trendWord = (slope) => (slope > 0.03 ? 'up' : slope < -0.03 ? 'down' : 'flat');

// 注文を出して、隠れていた値動きで決済まで進める
export function runTrade({ side, units, slPips, tpPips }, shown, hidden) {
  const dir = side === 'buy' ? 1 : -1;
  const last = shown.at(-1).close;
  const entry = round3(side === 'buy' ? last + SPREAD : last); // 買いはAsk、売りはBidで約定
  const sl = slPips ? round3(entry - dir * slPips * PIP) : null;
  const tp = tpPips ? round3(entry + dir * tpPips * PIP) : null;
  // 決済に使う値段: 買いはBid(=チャート)、売りはAsk(=チャート+スプレッド)
  const px = (v) => (side === 'buy' ? v : round3(v + SPREAD));
  let exit = null;
  let reason = 'time';
  let at = hidden.length - 1;
  for (let i = 0; i < hidden.length; i++) {
    const c = hidden[i];
    const [lo, hi, op] = [px(c.low), px(c.high), px(c.open)];
    const slHit = sl != null && (dir > 0 ? lo <= sl : hi >= sl);
    const tpHit = tp != null && (dir > 0 ? hi >= tp : lo <= tp);
    if (slHit) {
      // 窓を空けて損切りを飛び越えたら、始値で約定(スリッページ)
      const gapped = dir > 0 ? op < sl : op > sl;
      exit = gapped ? op : sl;
      reason = gapped ? 'slip' : 'sl';
      at = i;
      break;
    }
    if (tpHit) {
      exit = tp;
      reason = 'tp';
      at = i;
      break;
    }
  }
  if (exit == null) exit = px(hidden.at(-1).close);
  const pnl = Math.round((exit - entry) * dir * units);
  return { entry, sl, tp, exit: round3(exit), reason, at, pnl };
}

// 規律スコア(100点満点)。儲かったかではなく、ルールを守れたかで決まる
export function judgeRules({ side, units, slPips, tpPips }, { balance, slope }) {
  const risk = slPips ? Math.round(slPips * PIP * units) : null;
  const riskPct = risk == null ? null : Math.round((risk / balance) * 1000) / 10; // 小数第1位で判定
  const trend = trendWord(slope);
  const withTrend = trend === 'flat' ? null : (trend === 'up') === (side === 'buy');
  const checks = [
    { id: 'sl', ok: !!slPips, points: 40, label: '損切りを置いた', tip: '損切りがないと、急変で大きな損になることがあります。' },
    { id: 'risk', ok: riskPct != null && riskPct <= 2, points: 25, label: '1回の損失を資金の2%以内にした', tip: risk == null ? '損切りがないので、最大損失が決まっていません。' : `最大損失は${risk.toLocaleString('ja-JP')}円（資金の${riskPct.toFixed(1)}%）でした。` },
    { id: 'rr', ok: !!slPips && !!tpPips && tpPips >= slPips, points: 15, label: '利確幅を損切り幅以上にした', tip: '利益の幅が損失の幅より小さいと、勝率が高くないと残りません。' },
    { id: 'trend', ok: withTrend !== false, points: 20, label: trend === 'flat' ? '流れに逆らわなかった（方向がはっきりしない場面）' : '流れ（移動平均の向き）に沿った', tip: trend === 'flat' ? '方向がはっきりしない場面は、見送りも立派な判断です。' : '流れに逆らう取引は、損切りにかかりやすくなります。' },
  ];
  const score = checks.reduce((s, c) => s + (c.ok ? c.points : 0), 0);
  return { score, checks, risk, riskPct };
}

export const tradeXp = (score) => Math.round(score / 10);
