// 問題を作る関数
// choice: answer は正解の番号(0始まり) / ox: answer は true か false
// input: answer は数値 / match: pairs の左右を結ぶ
export const choice = (id, q, options, answer, explain, extra = {}) => ({ id, type: 'choice', q, options, answer, explain, ...extra });
export const ox = (id, q, answer, explain) => ({ id, type: 'ox', q, answer, explain });
export const input = (id, q, answer, unit, explain) => ({ id, type: 'input', q, answer, unit, explain });
export const match = (id, q, pairs, explain) => ({ id, type: 'match', q, pairs, explain });
