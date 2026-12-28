import * as U1 from './u1.js';
import * as U2 from './u2.js';
import * as U3 from './u3.js';
import * as U4 from './u4.js';
import * as U5 from './u5.js';
import * as A from './a.js';
import * as B from './b.js';
import * as C from './c.js';
import * as D from './d.js';
import * as E from './e.js';

const ALL = [U1, U2, U3, U4, U5, A, B, C, D, E];
export const INTROS = Object.assign({}, ...ALL.map((m) => m.INTROS));
export const EXPLAIN = Object.assign({}, ...ALL.map((m) => m.EXPLAIN));
export const PATCH = Object.assign({}, ...ALL.map((m) => m.PATCH ?? {}));
