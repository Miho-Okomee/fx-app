// オリジナルキャラクター「たぬ吉」（タヌキ）。表情: normal / happy / sad / wow
const INK = '#1E120B';

function star(cx, cy, outer, inner) {
  const pts = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? inner : outer;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(' ');
}

const EYES = {
  normal: `<g class="eyes"><circle cx="46" cy="61" r="6.5" fill="#fff"/><circle cx="74" cy="61" r="6.5" fill="#fff"/>
    <circle cx="47" cy="62" r="3.6" fill="${INK}"/><circle cx="75" cy="62" r="3.6" fill="${INK}"/>
    <circle cx="48.3" cy="60.6" r="1.3" fill="#fff"/><circle cx="76.3" cy="60.6" r="1.3" fill="#fff"/></g>`,
  happy: `<g fill="none" stroke="#FFF1DC" stroke-width="3.6" stroke-linecap="round"><path d="M40 64q6-8 12 0"/><path d="M68 64q6-8 12 0"/></g>`,
  sad: `<g class="eyes"><circle cx="46" cy="62" r="6" fill="#fff"/><circle cx="74" cy="62" r="6" fill="#fff"/>
    <circle cx="46" cy="64" r="3.4" fill="${INK}"/><circle cx="74" cy="64" r="3.4" fill="${INK}"/></g>
    <g stroke="${INK}" stroke-width="2.6" stroke-linecap="round"><path d="M36 50l13-6"/><path d="M84 50l-13-6"/></g>
    <path d="M84 68q4 7 0 10q-4-3 0-10z" fill="#7CC6FF"/>`,
  wow: `<circle cx="46" cy="61" r="7" fill="#fff"/><circle cx="74" cy="61" r="7" fill="#fff"/>
    <polygon points="${star(46, 61.5, 6.2, 2.7)}" fill="#FFB81F"/><polygon points="${star(74, 61.5, 6.2, 2.7)}" fill="#FFB81F"/>`,
};

const MOUTH = {
  normal: `<path d="M60 76v2.5M53.5 78.5q3.2 3.5 6.5 0q3.3 3.5 6.5 0" fill="none" stroke="${INK}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
  happy: `<path d="M52 78q8 12 16 0z" fill="#7A2B2B"/><path d="M55.5 82.5q4.5 3.5 9 0q-4.5-2.5-9 0z" fill="#FF8A8A"/>`,
  sad: `<path d="M54 84q6-5 12 0" fill="none" stroke="${INK}" stroke-width="2.4" stroke-linecap="round"/>`,
  wow: `<ellipse cx="60" cy="82" rx="5.5" ry="6.5" fill="#7A2B2B"/>`,
};

const EXTRA = {
  wow: `<circle cx="20" cy="88" r="7.5" fill="#9A6A45"/><circle cx="100" cy="88" r="7.5" fill="#9A6A45"/>
    <g fill="#FFB81F" class="sparkle"><polygon points="${star(12, 22, 6, 2)}"/><polygon points="${star(108, 26, 5, 1.7)}"/><polygon points="${star(110, 66, 4, 1.4)}"/></g>`,
  happy: `<circle cx="22" cy="96" r="7" fill="#9A6A45"/><circle cx="98" cy="96" r="7" fill="#9A6A45"/>`,
};

export function mascotInner(mood = 'normal') {
  return `<g class="bob">
  <ellipse cx="60" cy="107" rx="27" ry="13" fill="#9A6A45"/>
  <ellipse cx="60" cy="109" rx="15" ry="8" fill="#FFF1DC"/>
  <circle cx="31" cy="34" r="13" fill="#5A3A2A"/><circle cx="31" cy="35" r="6.5" fill="#E8B98F"/>
  <circle cx="89" cy="34" r="13" fill="#5A3A2A"/><circle cx="89" cy="35" r="6.5" fill="#E8B98F"/>
  <ellipse cx="60" cy="62" rx="41" ry="35" fill="#B37D52"/>
  <path d="M60 30c-9-3-13-14-5-22 9 3 13 14 5 22z" fill="#5DBB63"/>
  <path d="M59.5 29Q58 19 55 9" fill="none" stroke="#2E7D32" stroke-width="1.6" stroke-linecap="round"/>
  <ellipse cx="45" cy="61" rx="14" ry="11" transform="rotate(-18 45 61)" fill="#5A3A2A"/>
  <ellipse cx="75" cy="61" rx="14" ry="11" transform="rotate(18 75 61)" fill="#5A3A2A"/>
  <ellipse cx="60" cy="80" rx="19" ry="13" fill="#FFF1DC"/>
  <circle cx="32" cy="78" r="5.5" fill="#FF9C9C" opacity=".55"/><circle cx="88" cy="78" r="5.5" fill="#FF9C9C" opacity=".55"/>
  ${EYES[mood] ?? EYES.normal}
  <ellipse cx="60" cy="72.5" rx="5" ry="3.6" fill="${INK}"/>
  ${MOUTH[mood] ?? MOUTH.normal}
  ${EXTRA[mood] ?? ''}
</g>`;
}

export const mascotSVG = (mood) =>
  `<svg class="mascot" viewBox="0 0 120 122" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">${mascotInner(mood)}</svg>`;

export function mascot(mood = 'normal', anim = '') {
  const t = document.createElement('template');
  t.innerHTML = mascotSVG(mood);
  const svg = t.content.firstElementChild;
  if (anim) svg.classList.add(anim);
  return svg;
}
