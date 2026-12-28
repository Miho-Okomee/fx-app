// 文章の中の用語を見つけて、タップできる部分に分ける（長い言葉から優先、同じ用語は最初の1回だけ）
export function termIndex(glossary) {
  const words = [];
  for (const entry of glossary) for (const w of [entry.term, ...(entry.also ?? [])]) words.push([w, entry]);
  return words.sort((a, b) => b[0].length - a[0].length);
}

export function splitTerms(text, index, seen = new Set()) {
  const hits = [];
  for (const [w, entry] of index) {
    if (seen.has(entry)) continue;
    let from = 0;
    while (from <= text.length) {
      const at = text.indexOf(w, from);
      if (at < 0) break;
      const end = at + w.length;
      if (!hits.some((h) => at < h.end && end > h.start)) {
        hits.push({ start: at, end, entry });
        seen.add(entry);
        break;
      }
      from = at + 1;
    }
  }
  hits.sort((a, b) => a.start - b.start);
  const parts = [];
  let pos = 0;
  for (const h of hits) {
    if (h.start > pos) parts.push({ text: text.slice(pos, h.start) });
    parts.push({ text: text.slice(h.start, h.end), entry: h.entry });
    pos = h.end;
  }
  if (pos < text.length) parts.push({ text: text.slice(pos) });
  return parts;
}
