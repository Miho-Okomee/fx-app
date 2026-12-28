// index.html に、アプリが読み込むすべてのモジュールの <link rel="modulepreload"> を書き出す
// （読み込みが1段ずつ順番待ちにならず、遅い回線でも最初の表示が速くなる）
// 使い方: node scripts/preload.mjs
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export function moduleGraph(entry = 'src/app.js') {
  const out = [];
  const walk = (f) => {
    if (out.includes(f)) return;
    out.push(f);
    for (const m of readFileSync(f, 'utf8').matchAll(/(?:import\(?|from)\s*['"](\.[^'"]+)['"]/g)) walk(join(dirname(f), m[1]));
  };
  walk(entry);
  return out;
}

if (process.argv[1]?.endsWith('preload.mjs')) {
  // 図解ページ(intros)は後から読むので先読みしない
  const links = moduleGraph().slice(1).filter((f) => !f.startsWith('src/intros/')).map((f) => `  <link rel="modulepreload" href="${f}">`).join('\n');
  const html = readFileSync('index.html', 'utf8')
    .replace(/\n  <!-- modulepreload -->[\s\S]*?<!-- \/modulepreload -->/, '')
    .replace('  <script type="module" src="src/app.js"></script>', `  <!-- modulepreload -->\n${links}\n  <!-- /modulepreload -->\n  <script type="module" src="src/app.js"></script>`);
  writeFileSync('index.html', html);
  console.log(`${moduleGraph().length - 1} modules preloaded`);
}
