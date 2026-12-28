import * as U1 from './u1.js';
import * as U2 from './u2.js';
import * as U3 from './u3.js';
import * as U4 from './u4.js';

const ALL = [U1, U2, U3, U4];
export const INTROS = Object.assign({}, ...ALL.map((m) => m.INTROS));
export const EXPLAIN = Object.assign({}, ...ALL.map((m) => m.EXPLAIN));
export const PATCH = Object.assign({}, ...ALL.map((m) => m.PATCH ?? {}));
