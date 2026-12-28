// レッスン前の図解(SVG)。色は画面のテーマ変数を使う
const svg = (body, label, h = 190) =>
  `<svg class="fig" viewBox="0 0 320 ${h}" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">${body}</svg>`;
const t = (x, y, s, { size = 13, color = '--text', weight = 800, anchor = 'middle' } = {}) =>
  `<text x="${x}" y="${y}" text-anchor="${anchor}" style="fill:var(${color});font-size:${size}px;font-weight:${weight}">${s}</text>`;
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
