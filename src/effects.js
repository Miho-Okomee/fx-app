export const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

const COLORS = ['#6C4CF1', '#11A598', '#F57C2B', '#E0458C', '#2E7BDB', '#FFB81F'];

export function confetti(count = 90) {
  if (reducedMotion()) return;
  const layer = document.createElement('div');
  layer.className = 'confetti';
  layer.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < count; i++) {
    const p = document.createElement('i');
    p.style.cssText = `left:${Math.random() * 100}%;background:${COLORS[i % COLORS.length]};`
      + `--dx:${(Math.random() - 0.5) * 180}px;--r:${Math.random() * 720 - 360}deg;`
      + `animation-delay:${Math.random() * 0.5}s;animation-duration:${1.8 + Math.random() * 1.4}s;`
      + `width:${6 + Math.random() * 6}px;height:${8 + Math.random() * 9}px`;
    layer.append(p);
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 4000);
}

export function countUp(node, to, ms = 900) {
  if (reducedMotion()) {
    node.textContent = `+${to}`;
    return;
  }
  const start = performance.now();
  const step = (now) => {
    const t = Math.min((now - start) / ms, 1);
    node.textContent = `+${Math.round(to * (1 - (1 - t) ** 3))}`;
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
