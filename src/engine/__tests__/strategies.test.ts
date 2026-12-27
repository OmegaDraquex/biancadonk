import { describe, expect, it } from 'vitest';
import { createRng } from '../generator';
import { explainProblem, STRATEGIES } from '../strategies';

describe('strategies', () => {
  it('generates valid worked examples and practice problems for every strategy card', () => {
    const rng = createRng(2026);
    for (const strat of STRATEGIES) {
      expect(strat.examples.length).toBeGreaterThan(0);
      const p = strat.generatePracticeProblem(rng, 0);
      const sol = explainProblem(p);
      expect(sol.steps.length).toBeGreaterThan(0);
      expect(sol.finalText.length).toBeGreaterThan(0);
    }
  });
});
