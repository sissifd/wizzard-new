import { describe, it, expect } from 'vitest';
import { rootKey, suffixOf, kpiCounts, newSuffixes, buildTree } from './tp';
import type { TP } from '../api/types';

describe('TP domain logic', () => {
  it('rootKey pads ds100 to 7 with dashes + WE + number right-aligned to 7', () => {
    expect(rootKey('NI', '2006')).toBe('NI-----WE---2006');
    expect(rootKey('NRB', '806')).toBe('NRB----WE----806');
  });

  it('suffixOf returns tpKey from index 16', () => {
    expect(suffixOf('NI-----WE---2006ZUBA-VE-01')).toBe('ZUBA-VE-01');
  });

  it('kpiCounts splits automatic vs optional', () => {
    const tps = [{ isAutomatic: true }, { isAutomatic: true }, { isAutomatic: false }] as any;
    expect(kpiCounts(tps, 2)).toEqual({ total: 3, a: 2, o: 1, open: 2 });
  });

  it('newSuffixes returns suffixes present in next but not prev', () => {
    const p = [{ tpKey: 'NI-----WE---2006ZUBA-' }] as any;
    const n = [{ tpKey: 'NI-----WE---2006ZUBA-' }, { tpKey: 'NI-----WE---2006ZUBA-VE-01' }] as any;
    expect(newSuffixes(p, n)).toEqual(['ZUBA-VE-01']);
  });

  it('buildTree nests by parentTpKey, roots are parentTpKey null', () => {
    const tps: TP[] = [
      {
        tpKey: 'NI-----WE---2006ROOT',
        posNr: '1',
        tpLabel: 'Root',
        area: 'A',
        level: 1,
        parentTpKey: null,
        isAutomatic: false,
        planergruppe: 'P1',
        klassen: 'K1',
        regel: null,
        muster: 'M1',
      },
      {
        tpKey: 'NI-----WE---2006CHILD',
        posNr: '2',
        tpLabel: 'Child',
        area: 'A',
        level: 2,
        parentTpKey: 'NI-----WE---2006ROOT',
        isAutomatic: false,
        planergruppe: 'P1',
        klassen: 'K1',
        regel: null,
        muster: 'M1',
      },
    ];
    const tree = buildTree(tps);
    expect(tree).toHaveLength(1);
    expect(tree[0].tp.tpKey).toBe('NI-----WE---2006ROOT');
    expect(tree[0].children).toHaveLength(1);
    expect(tree[0].children[0].tp.tpKey).toBe('NI-----WE---2006CHILD');
  });
});
