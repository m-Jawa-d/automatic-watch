import { mainPlate, trainBridge, barrelBridge, balanceCock, palletBridge, minuteCover, autoLower, autoUpper, screws, jewels } from './structure.js';
import { train, escapement, power, automatic } from './movement.js';
import { keyless, motionWorks } from './keyless.js';
import { display, exterior } from './exterior.js';

/** Every named object of the watch. */
export const PARTS = [
  mainPlate, trainBridge, barrelBridge, balanceCock, palletBridge, minuteCover, autoLower, autoUpper,
  ...jewels, ...train, ...escapement, ...power, ...automatic, ...keyless, ...motionWorks, ...display, ...exterior, ...screws,
];
export const PART = Object.fromEntries(PARTS.map((p) => [p.id, p]));
