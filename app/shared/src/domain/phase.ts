import type { Phase, Question } from '../api/types';

/**
 * Determine the current phase based on session, question, and TP state.
 *
 * Rules:
 * - If no session exists → 'new'
 * - If submitted flag is true → 'submitted'
 * - If nextQuestion exists → 'interview'
 * - If no nextQuestion and openCount > 0 → 'interview'
 * - If no nextQuestion, openCount == 0, and tpCount > 0 → 'ready'
 */
export function phaseOf(state: {
  hasSession: boolean;
  nextQuestion: Question | null;
  openCount: number;
  tpCount: number;
  submitted: boolean;
}): Phase {
  const { hasSession, nextQuestion, openCount, tpCount, submitted } = state;

  if (!hasSession) {
    return 'new';
  }

  if (submitted) {
    return 'submitted';
  }

  if (nextQuestion) {
    return 'interview';
  }

  if (openCount > 0) {
    return 'interview';
  }

  return tpCount > 0 ? 'ready' : 'interview';
}
