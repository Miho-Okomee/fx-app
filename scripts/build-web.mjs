// アプリに入れるWebファイルを www/ にまとめる(Capacitor用)
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const out = 'www';
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
for (const f of ['index.html', 'style.css', 'manifest.webmanifest', 'sw.js', 'src', 'icons']) cpSync(f, `${out}/${f}`, { recursive: true });
// アプリでは画面を状態バーの下から始める(Webの全画面表示設定を外す)
const page = `${out}/index.html`;
writeFileSync(page, readFileSync(page, 'utf8').replace(', viewport-fit=cover', ''));
console.log('www/ にコピーしました');
