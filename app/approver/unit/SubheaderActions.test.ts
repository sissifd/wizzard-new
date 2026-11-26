import { describe, it, expect } from 'vitest';
import { isEditable } from '../src/components/SubheaderActions';

// isEditable is the in-component guard that shows/hides Freigeben, Zurückweisen,
// and TP hinzufügen buttons. Backend's listPendingSessions only returns
// 'submitted' and 'editing' sessions, so testing these status values via
// E2E would only verify that approved sessions disappear from the list —
// not that the button guard itself is correct. This unit test closes that gap.
describe('isEditable', () => {
  it('returns true for submitted', () => {
    expect(isEditable('submitted')).toBe(true);
  });

  it('returns true for editing', () => {
    expect(isEditable('editing')).toBe(true);
  });

  it('returns false for created', () => {
    expect(isEditable('created')).toBe(false);
  });

  it('returns false for failed', () => {
    expect(isEditable('failed')).toBe(false);
  });

  it('returns false for approved', () => {
    expect(isEditable('approved')).toBe(false);
  });

  it('returns false for open', () => {
    expect(isEditable('open')).toBe(false);
  });
});
