import type { InputMode, NearMissInfo, Problem } from './types';

export interface KeypadState {
  buffer: string;
  hadCorrection: boolean;
  errorFlash: boolean;
  status: 'typing' | 'solved' | 'wrong';
}

export type KeyEvent =
  | { type: 'digit'; value: string }
  | { type: 'dot' }
  | { type: 'negate' }
  | { type: 'backspace' }
  | { type: 'clear' }
  | { type: 'submit' };

export function createKeypadState(): KeypadState {
  return {
    buffer: '',
    hadCorrection: false,
    errorFlash: false,
    status: 'typing',
  };
}

export function clearErrorFlash(state: KeypadState): KeypadState {
  if (!state.errorFlash) return state;
  return { ...state, errorFlash: false };
}

export function parseNumericInput(raw: string): number | null {
  const s = raw.trim();
  if (!s || s === '-' || s === '.' || s === '-.' || s.endsWith('.')) return null;
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const val = Number(s);
  return Number.isFinite(val) ? val : null;
}

export function isAnswerMatch(
  rawInput: string,
  expectedAnswer: number,
  tolerance: number = 1e-6
): boolean {
  const parsed = parseNumericInput(rawInput);
  if (parsed === null) return false;
  return Math.abs(parsed - expectedAnswer) <= tolerance;
}

/**
 * Authentic Near-Miss detection ONLY on genuinely close submitted misses:
 *  - Single carry/off-by-1 error: |diff| in {1, 10, 100}
 *  - OR relative error <= 5% (non-zero target)
 */
export function detectNearMiss(
  rawInput: string,
  problem: Pick<Problem, 'expectedAnswer'>
): NearMissInfo | null {
  const guess = parseNumericInput(rawInput);
  if (guess === null) return null;
  const diff = Math.abs(guess - problem.expectedAnswer);
  if (diff <= 1e-6) return null;

  if (Math.abs(diff - 1) < 1e-6) {
    return { label: 'So close — off by 1' };
  }
  if (Math.abs(diff - 10) < 1e-6) {
    return { label: 'So close — off by 10' };
  }
  if (Math.abs(diff - 100) < 1e-6) {
    return { label: 'So close — off by 100' };
  }
  if (Math.abs(problem.expectedAnswer) > 0) {
    const rel = diff / Math.abs(problem.expectedAnswer);
    if (rel <= 0.05) {
      const pct = Math.max(1, Math.round(rel * 100));
      return { label: `So close — within ${pct}%` };
    }
  }
  return null;
}

/**
 * Pure keypad state machine for fixed 4x4 Calculator keypad:
 *  - auto_advance: exact integer match immediately solves (no Enter key).
 *    Audit patch: ANY keystroke exceeding expectedText.length sets hadCorrection = true
 *    so digit-mashing can never earn first_try_clean = true.
 *  - submit: used for decimals/negatives.
 */
export function applyKeyPress(
  state: KeypadState,
  event: KeyEvent,
  inputMode: InputMode,
  problem: Pick<Problem, 'expectedAnswer' | 'expectedText' | 'tolerance' | 'allowNegative'>
): KeypadState {
  if (state.status !== 'typing') return state;

  const expectedStr = problem.expectedText.replace(/−/g, '-').trim();

  if (event.type === 'clear') {
    return {
      ...state,
      buffer: '',
      hadCorrection: state.buffer.length > 0 ? true : state.hadCorrection,
      errorFlash: false,
    };
  }

  if (event.type === 'backspace') {
    if (state.buffer.length === 0) return state;
    return {
      ...state,
      buffer: state.buffer.slice(0, -1),
      hadCorrection: true,
      errorFlash: false,
    };
  }

  if (event.type === 'negate') {
    const next = state.buffer.startsWith('-')
      ? state.buffer.slice(1)
      : `-${state.buffer}`;
    return {
      ...state,
      buffer: next,
      errorFlash: false,
    };
  }

  if (event.type === 'dot') {
    if (state.buffer.includes('.')) return state;
    return {
      ...state,
      buffer: state.buffer.length === 0 || state.buffer === '-' ? `${state.buffer}0.` : `${state.buffer}.`,
      errorFlash: false,
    };
  }

  if (event.type === 'submit') {
    if (!state.buffer) return state;
    const ok = isAnswerMatch(state.buffer, problem.expectedAnswer, problem.tolerance);
    return {
      ...state,
      errorFlash: !ok,
      status: ok ? 'solved' : 'wrong',
    };
  }

  // Digit key
  if (state.buffer.length >= 10) {
    return { ...state, hadCorrection: true };
  }

  const nextBuffer = state.buffer === '0' ? event.value : `${state.buffer}${event.value}`;

  if (inputMode === 'auto_advance') {
    const exceedsLength = nextBuffer.length > expectedStr.length;
    const wrongPrefix = !expectedStr.startsWith(nextBuffer);
    const exactMatch = nextBuffer === expectedStr || isAnswerMatch(nextBuffer, problem.expectedAnswer, problem.tolerance);

    if (exactMatch && !exceedsLength) {
      return {
        ...state,
        buffer: nextBuffer,
        errorFlash: false,
        status: 'solved',
      };
    }

    return {
      ...state,
      buffer: nextBuffer,
      hadCorrection: state.hadCorrection || exceedsLength || wrongPrefix,
      errorFlash: false,
    };
  }

  return {
    ...state,
    buffer: nextBuffer,
    errorFlash: false,
  };
}
