import { makeRig } from './collide.js';
import { weigh as measure } from '../src/core/weigh.js';
import { densityOf } from '../src/parts/facts.js';

export const weigh = (id) => measure(makeRig((d) => d.id === id).parts.get(id).body.children, densityOf(id));
