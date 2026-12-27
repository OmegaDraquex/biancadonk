import { describe, expect, it } from 'vitest';
import {
  applyKeyPress,
  createKeypadState,
  detectNearMiss,
  isAnswerMatch,
} from '../keypadLogic';

describe('keypadLogic v2', () => {
  it('auto-advances on exact integer match and marks clean', () => {
    const p = { expectedAnswer: 42, expectedText: '42', allowNegative: false };
    let s = createKeypadState();
    s = applyKeyPress(s, { type: 'digit', value: '4' }, 'auto_advance', p);
    s = applyKeyPress(s, { type: 'digit', value: '2' }, 'auto_advance', p);
    expect(s.status).toBe('solved');
    expect(s.hadCorrection).toBe(false);
  });

  it('marks hadCorrection=true when typing beyond expected length (anti-spam guard)', () => {
    const p = { expectedAnswer: 42, expectedText: '42', allowNegative: false };
    let s = createKeypadState();
    s = applyKeyPress(s, { type: 'digit', value: '1' }, 'auto_advance', p);
    s = applyKeyPress(s, { type: 'digit', value: '2' }, 'auto_advance', p);
    s = applyKeyPress(s, { type: 'digit', value: '3' }, 'auto_advance', p);
    expect(s.hadCorrection).toBe(true);
    expect(s.status).toBe('typing');
  });

  it('handles decimal & negative submit mode cleanly', () => {
    const p = { expectedAnswer: -12.5, expectedText: '-12.5', allowNegative: true };
    let s = createKeypadState();
    s = applyKeyPress(s, { type: 'negate' }, 'submit', p);
    for (const ch of ['1', '2']) {
      s = applyKeyPress(s, { type: 'digit', value: ch }, 'submit', p);
    }
    s = applyKeyPress(s, { type: 'dot' }, 'submit', p);
    s = applyKeyPress(s, { type: 'digit', value: '5' }, 'submit', p);
    s = applyKeyPress(s, { type: 'submit' }, 'submit', p);
    expect(s.status).toBe('solved');
    expect(isAnswerMatch('-12.5', -12.5)).toBe(true);
  });

  it('detects authentic near-misses only (off by 1/10/100 or <=5%)', () => {
    expect(detectNearMiss('1586', { expectedAnswer: 1596 })?.label).toBe('So close — off by 10');
    expect(detectNearMiss('99', { expectedAnswer: 100 })?.label).toBe('So close — off by 1');
    expect(detectNearMiss('96', { expectedAnswer: 100 })?.label).toBe('So close — within 4%');
    expect(detectNearMiss('50', { expectedAnswer: 100 })).toBeNull();
  });
});
