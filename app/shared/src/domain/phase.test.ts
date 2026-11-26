import { describe, it, expect } from 'vitest';
import { phaseOf } from './phase';
import type { Question } from '../api/types';

describe('Phase domain logic', () => {
  it('no session → new', () => {
    expect(
      phaseOf({
        hasSession: false,
        nextQuestion: null,
        openCount: 0,
        tpCount: 0,
        submitted: false,
      })
    ).toBe('new');
  });

  it('session with nextQuestion → interview', () => {
    expect(
      phaseOf({
        hasSession: true,
        nextQuestion: {} as Question,
        openCount: 1,
        tpCount: 16,
        submitted: false,
      })
    ).toBe('interview');
  });

  it('no nextQuestion, open 0, tps>0 → ready', () => {
    expect(
      phaseOf({
        hasSession: true,
        nextQuestion: null,
        openCount: 0,
        tpCount: 25,
        submitted: false,
      })
    ).toBe('ready');
  });

  it('no nextQuestion but open>0 → interview (not ready)', () => {
    expect(
      phaseOf({
        hasSession: true,
        nextQuestion: null,
        openCount: 2,
        tpCount: 16,
        submitted: false,
      })
    ).toBe('interview');
  });

  it('submitted flag → submitted', () => {
    expect(
      phaseOf({
        hasSession: true,
        nextQuestion: null,
        openCount: 0,
        tpCount: 25,
        submitted: true,
      })
    ).toBe('submitted');
  });

  it('phaseOf: no nextQuestion, openCount 0, tpCount 0 → interview', () => {
    expect(
      phaseOf({
        hasSession: true,
        nextQuestion: null,
        openCount: 0,
        tpCount: 0,
        submitted: false,
      })
    ).toBe('interview');
  });
});
