import { describe, it, expect } from 'vitest';
import { t } from './index';

describe('i18n helper', () => {
  it('t interpolates params', () => {
    expect(t('instandhalter.toastSubmitted', { count: 25 })).toBe('Eingereicht · 25 TPs');
  });

  it('t returns key when missing', () => {
    expect(t('nope.nope')).toBe('nope.nope');
  });

  it('t returns key for partially missing path', () => {
    expect(t('common.doesNotExist')).toBe('common.doesNotExist');
  });

  it('t returns plain string when no params', () => {
    expect(t('common.cancel')).toBe('Abbrechen');
  });
});
