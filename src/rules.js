import {GATE_PROGRESS} from './board.js';
// Keep house rules here, separate from board rendering and player controls.
export const PRESETS = {
  vietnam: { dice: 2, horses: 4, targetSteps: [3,4,5,6], release: 'pair-or-one-six', bonusOnRelease: true },
  quick: { dice: 1, horses: 2, targetSteps: [5,6], release: 'one-or-six', bonusOnRelease: true }
};
export const DEFAULT_RULES = {
  blockPassing: true,
  capture: true,
  exactGate: true,
  // At the gate or in the lane, choose a higher face, never a sum.
  homeMode: 'higher-face',
  bonusOnCapture: false,
  gateProgress: GATE_PROGRESS
};
export function rulesFor(preset = 'vietnam', overrides = {}) {
  return { ...DEFAULT_RULES, ...PRESETS[preset], ...overrides };
}
export function canRelease(dice, rules) {
  if (rules.release === 'any') return true;
  if (rules.release === 'one-or-six') return dice.includes(1) || dice.includes(6);
  return dice.length === 2 && (dice[0] === dice[1] || (dice.includes(1) && dice.includes(6)));
}
