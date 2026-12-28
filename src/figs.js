// レッスン前の図解(SVG)。色は画面のテーマ変数を使う
const svg = (body, label, h = 190) =>
  `<svg class="fig" viewBox="0 0 320 ${h}" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const t = (x, y, s, { size = 13, color = '--text', weight = 800, anchor = 'middle', halo = false } = {}) =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" style="fill:var(${color});font-size:${size}px;font-weight:${weight}${halo ? ';paint-order:stroke;stroke:var(--bg);stroke-width:4px;stroke-linejoin:round' : ''}">${s}</text>`;
const coin = (x, y, s, color) =>
  `<circle cx="${x}" cy="${y}" r="30" style="fill:var(${color})"/><text x="${x}" y="${y + 8}" text-anchor="middle" style="fill:#fff;font-size:24px;font-weight:900">${s}</text>`;
const dot = (x, y, color) => `<circle cx="${x}" cy="${y}" r="7" style="fill:var(${color});stroke:var(--card);stroke-width:3"/>`;
const line = (pts, color, w = 4) => `<polyline points="${pts}" style="fill:none;stroke:var(${color});stroke-width:${w};stroke-linejoin:round;stroke-linecap:round"/>`;
const dash = (x1, y1, x2, y2, color = '--sub') => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" style="stroke:var(${color});stroke-width:2;stroke-dasharray:5 4"/>`;
const arrow = (x1, y1, x2, y2, color) => {
  const a = Math.atan2(y2 - y1, x2 - x1);
  const p = (d, r) => `${x2 - 12 * Math.cos(a + r)},${y2 - 12 * Math.sin(a + r)}`;
  return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" style="stroke:var(${color});stroke-width:4;stroke-linecap:round"/><polygon points="${x2},${y2} ${p(0, 0.5)} ${p(0, -0.5)}" style="fill:var(${color})"/>`;
};
const box = (x, y, w, h, color) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" style="fill:var(--card);stroke:var(${color});stroke-width:3"/>`;

export const FIGS = {
  exchange: () => svg(
    coin(70, 80, '¥', '--u3') + coin(250, 80, '$', '--ok')
    + arrow(112, 68, 208, 68, '--accent') + arrow(208, 96, 112, 96, '--accent')
    + t(160, 58, '交換', { size: 12, color: '--accent-text' })
    + t(70, 135, '円') + t(250, 135, '米ドル')
    + t(160, 172, '値段（レート）は毎日・毎秒かわる', { size: 12, color: '--sub', weight: 700 }),
    '円と米ドルを交換する図'),

  rate: () => svg(
    box(20, 40, 110, 70, '--ok') + t(75, 70, 'USD', { size: 12, color: '--sub' }) + t(75, 96, '1ドル', { size: 20 })
    + t(160, 88, '＝', { size: 28 })
    + box(190, 40, 110, 70, '--u3') + t(245, 70, 'JPY', { size: 12, color: '--sub' }) + t(245, 96, '150円', { size: 20 })
    + t(160, 150, 'USD/JPY ＝ 150', { size: 16, color: '--accent-text' })
    + t(160, 174, '左の通貨1つが、右の通貨でいくらか', { size: 12, color: '--sub', weight: 700 }),
    '1ドルは150円という意味の図'),

  weak: () => svg(
    box(20, 30, 120, 60, '--line-d') + t(80, 55, '1ドル', { size: 12, color: '--sub' }) + t(80, 78, '150円', { size: 20 })
    + arrow(150, 60, 172, 60, '--ng')
    + box(182, 30, 120, 60, '--ng') + t(242, 55, '1ドル', { size: 12, color: '--sub' }) + t(242, 78, '155円', { size: 20, color: '--ng-text' })
    + t(160, 122, 'ドルを買うのに、円がたくさんいる', { size: 13 })
    + t(160, 146, '＝ 円の力が弱くなった ＝ 円安', { size: 15, color: '--ng-text' })
    + t(160, 174, '反対に 150円→145円 は「円高」', { size: 12, color: '--sub', weight: 700 }),
    '150円から155円になると円安になる図'),

  long: () => svg(
    dash(20, 140, 300, 140) + dash(20, 50, 300, 50)
    + line('30,140 70,128 100,134 140,108 175,116 215,86 245,92 285,50', '--ok')
    + dot(30, 140, '--accent') + dot(285, 50, '--gold')
    + t(36, 164, '① 150円で買う', { anchor: 'start', color: '--accent-text' })
    + t(285, 32, '② 151円で売る', { anchor: 'end', color: '--gold-text' })
    + `<rect x="230" y="104" width="84" height="26" rx="13" style="fill:var(--okbg)"/>` + t(272, 122, '＋1円の利益', { size: 12, color: '--ok-text' })
    + t(10, 182, '安く買って → 高く売る', { anchor: 'start', size: 12, color: '--sub', weight: 700 }),
    'ロング: 150円で買い、151円に上がったところで売って1円の利益になる図'),

  short: () => svg(
    dash(20, 50, 300, 50) + dash(20, 140, 300, 140)
    + line('30,50 70,62 100,56 140,82 175,74 215,104 245,98 285,140', '--ng')
    + dot(30, 50, '--accent') + dot(285, 140, '--gold')
    + t(36, 32, '① 151円で売る', { anchor: 'start', color: '--accent-text' })
    + t(285, 164, '② 150円で買い戻す', { anchor: 'end', color: '--gold-text' })
    + `<rect x="200" y="58" width="84" height="26" rx="13" style="fill:var(--okbg)"/>` + t(242, 76, '＋1円の利益', { size: 12, color: '--ok-text' })
    + t(10, 182, '高く売って → 安く買い戻す', { anchor: 'start', size: 12, color: '--sub', weight: 700 }),
    'ショート: 151円で売り、150円に下がったところで買い戻して1円の利益になる図'),

  choose: () => svg(
    box(10, 20, 145, 140, '--ok') + arrow(50, 80, 110, 40, '--ok')
    + t(82, 108, '上がりそう', { size: 14 }) + t(82, 136, 'ロング（買い）', { size: 14, color: '--ok-text' })
    + box(165, 20, 145, 140, '--ng') + arrow(205, 40, 265, 80, '--ng')
    + t(237, 108, '下がりそう', { size: 14 }) + t(237, 136, 'ショート（売り）', { size: 14, color: '--ng-text' })
    + t(160, 184, '下がる場面でも利益をねらえる', { size: 12, color: '--sub', weight: 700 }),
    '上がりそうならロング、下がりそうならショートを選ぶ図'),

  loss: () => svg(
    dash(20, 50, 300, 50) + dash(20, 140, 300, 140)
    + line('30,50 70,58 100,52 140,80 175,72 215,104 245,96 285,140', '--ng')
    + dot(30, 50, '--accent') + dot(285, 140, '--ng')
    + t(36, 32, '① 150円で買ったのに…', { anchor: 'start', color: '--accent-text' })
    + t(285, 164, '② 149円に下がった', { anchor: 'end', color: '--ng-text' })
    + `<rect x="200" y="58" width="84" height="26" rx="13" style="fill:var(--ngbg)"/>` + t(242, 76, '−1円の損', { size: 12, color: '--ng-text' })
    + t(10, 182, 'ロングは下がると損、ショートは上がると損', { anchor: 'start', size: 12, color: '--sub', weight: 700 }),
    'ロングで買ったあと値段が下がり、1円の損になる図'),
};

// ---------- 説明から図を作る(各レッスンの図解ページ用) ----------
const TONE = { good: '--ok', bad: '--ng', buy: '--accent', sell: '--gold', yen: '--u3', usd: '--ok', neutral: '--line-d', main: '--accent', warn: '--fire' };
const TONE_TEXT = { good: '--ok-text', bad: '--ng-text', buy: '--accent-text', sell: '--gold-text', yen: '--text', usd: '--text', neutral: '--text', main: '--accent-text', warn: '--ng-text' };
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// kind: 'line' 値動きの線 / 'boxes' 四角を並べる / 'flow' 手順 / 'bars' 棒で比べる
const KINDS = {
  line({ points, marks = [], levels = [], badge, caption, tone = 'main' }, label) {
    const lo = Math.min(...points, ...levels.map((l) => l[0]));
    const hi = Math.max(...points, ...levels.map((l) => l[0]));
    const x = (i) => 24 + (i * 222) / Math.max(points.length - 1, 1); // 右側は水準の文字用にあける
    const y = (v) => 140 - ((v - lo) / (hi - lo || 1)) * 95;
    let body = levels.map(([v, l]) => dash(14, y(v), 252, y(v)) + (l ? t(256, y(v) + 4, esc(l), { anchor: 'start', size: 11, color: '--sub', weight: 700, halo: true }) : '')).join('');
    body += line(points.map((v, i) => `${x(i)},${y(v)}`).join(' '), TONE[tone] ?? '--accent');
    for (const [i, l, tn = 'buy'] of marks) {
      const py = y(points[i]);
      const above = py > 90; // 下の方の点は上に、上の方の点は下に文字を置く
      const tx = Math.min(Math.max(x(i), 56), 214);
      body += dot(x(i), py, TONE[tn]) + t(tx, above ? py - 14 : py + 24, esc(l), { color: TONE_TEXT[tn], size: 12, halo: true });
    }
    if (badge) {
      const [i, l, tn = 'good'] = badge;
      const by = 76;
      const bx = Math.min(Math.max(x(i) - 110, 60), 150);
      body += `<rect x="${bx}" y="${by}" width="96" height="24" rx="12" style="fill:var(${tn === 'bad' ? '--ngbg' : '--okbg'})"/>`
        + t(bx + 48, by + 17, esc(l), { size: 12, color: TONE_TEXT[tn] });
    }
    if (caption) body += t(160, 182, esc(caption), { size: 12, color: '--sub', weight: 700 });
    return svg(body, label);
  },
  boxes({ items, between = '→', caption, sub }, label) {
    const n = items.length;
    const gap = 26;
    const w = (300 - gap * (n - 1)) / n;
    let body = '';
    items.forEach(([small, big, tn = 'neutral'], i) => {
      const bx = 10 + i * (w + gap);
      body += box(bx, 30, w, 76, TONE[tn]) + t(bx + w / 2, 58, esc(small), { size: 11, color: '--sub' })
        + t(bx + w / 2, 88, esc(big), { size: big.length > 6 ? 14 : 18, color: TONE_TEXT[tn] });
      if (i < n - 1) body += t(bx + w + gap / 2, 76, esc(between), { size: 18 });
    });
    if (sub) body += t(160, 140, esc(sub), { size: 14, color: '--accent-text' });
    if (caption) body += t(160, 172, esc(caption), { size: 12, color: '--sub', weight: 700 });
    return svg(body, label);
  },
  flow({ steps, caption }, label) {
    const n = steps.length;
    const w = (300 - 18 * (n - 1)) / n;
    let body = '';
    steps.forEach(([emoji, l], i) => {
      const bx = 10 + i * (w + 18);
      body += box(bx, 26, w, 104, '--line-d') + `<text x="${bx + w / 2}" y="70" text-anchor="middle" style="font-size:28px">${emoji}</text>`
        + t(bx + w / 2, 92, esc(l[0] ?? l), { size: 11 }) + (Array.isArray(l) && l[1] ? t(bx + w / 2, 110, esc(l[1]), { size: 11 }) : '')
        + t(bx + 14, 44, String(i + 1), { size: 11, color: '--accent-text' });
      if (i < n - 1) body += arrow(bx + w + 2, 78, bx + w + 16, 78, '--accent');
    });
    if (caption) body += t(160, 168, esc(caption), { size: 12, color: '--sub', weight: 700 });
    return svg(body, label);
  },
  // candles: [[始値, 高値, 安値, 終値, 下の文字], ...] 1〜3本。annotate で1本目に4つの値段の名前を付ける
  candle({ candles, annotate = false, caption }, label) {
    const all = candles.flatMap((c) => c.slice(0, 4));
    const lo = Math.min(...all);
    const hi = Math.max(...all);
    const y = (v) => 150 - ((v - lo) / (hi - lo || 1)) * 120;
    const n = candles.length;
    let body = '';
    candles.forEach(([o, h, l, c, name], i) => {
      const cx = annotate && n === 1 ? 110 : 160 + (i - (n - 1) / 2) * 130;
      const up = c >= o;
      const col = '--text'; // 問題のローソク足と同じ: 陽線は白抜き、陰線は塗りつぶし
      body += `<line x1="${cx}" y1="${y(h)}" x2="${cx}" y2="${y(l)}" style="stroke:var(${col});stroke-width:3"/>`
        + `<rect x="${cx - 22}" y="${y(Math.max(o, c))}" width="44" height="${Math.max(Math.abs(y(o) - y(c)), 3)}" rx="3" style="fill:var(${up ? '--card' : '--text'});stroke:var(${col});stroke-width:3"/>`;
      if (name) body += t(cx, 172, esc(name), { size: 12, color: up ? '--ok-text' : '--ng-text' });
      if (annotate && i === 0) {
        const tag = (v, text, side) => {
          const tx = side > 0 ? cx + 70 : cx - 70;
          return `<line x1="${cx + side * 24}" y1="${y(v)}" x2="${tx - side * 4}" y2="${y(v)}" style="stroke:var(--sub);stroke-width:1.5;stroke-dasharray:3 3"/>`
            + t(tx, y(v) + 4, esc(text), { size: 12, anchor: side > 0 ? 'start' : 'end', halo: true });
        };
        body += tag(h, '高値（一番高い）', 1) + tag(l, '安値（一番安い）', 1)
          + tag(o, up ? '始値' : '始値', -1) + tag(c, '終値', -1);
      }
    });
    if (caption) body += t(160, 188, esc(caption), { size: 12, color: '--sub', weight: 700 });
    return svg(body, label, 196);
  },
  bars({ items, caption, unit = '' }, label) {
    const max = Math.max(...items.map((it) => Math.abs(it[1])));
    const n = items.length;
    const w = Math.min(70, (280 - 20 * (n - 1)) / n);
    const total = n * w + (n - 1) * 20;
    let body = `<line x1="10" y1="140" x2="310" y2="140" style="stroke:var(--line-d);stroke-width:2"/>`;
    items.forEach(([l, v, tn = 'main', note], i) => {
      const bx = 160 - total / 2 + i * (w + 20);
      const h = (Math.abs(v) / (max || 1)) * 96;
      body += `<rect x="${bx}" y="${140 - h}" width="${w}" height="${h}" rx="8" style="fill:var(${TONE[tn]})"/>`
        + t(bx + w / 2, 132 - h, esc(note ?? `${v.toLocaleString('ja-JP')}${unit}`), { size: 12, color: TONE_TEXT[tn] })
        + t(bx + w / 2, 158, esc(l), { size: 12 });
    });
    if (caption) body += t(160, 182, esc(caption), { size: 12, color: '--sub', weight: 700 });
    return svg(body, label);
  },
};

export function renderFig(fig, label = '説明の図') {
  if (typeof fig === 'string') return FIGS[fig]?.() ?? null;
  return KINDS[fig?.kind]?.(fig, esc(fig.alt ?? label)) ?? null;
}
