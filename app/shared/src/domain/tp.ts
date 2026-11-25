import type { TP, TreeNode } from '../api/types';

/**
 * Generate the root key from ds100 and switchNumber.
 * ds100 is padded to 7 chars with dashes, followed by 'WE', followed by switchNumber right-aligned to 7 with dashes.
 */
export function rootKey(ds100: string, switchNumber: string): string {
  return ds100.padEnd(7, '-') + 'WE' + switchNumber.padStart(7, '-');
}

/**
 * Extract suffix from tpKey starting at index 16.
 */
export function suffixOf(tpKey: string): string {
  return tpKey.substring(16);
}

/**
 * Count total TPs, automatic TPs, optional TPs, and openCount.
 */
export function kpiCounts(
  tps: TP[],
  openCount: number
): { total: number; a: number; o: number; open: number } {
  const total = tps.length;
  const a = tps.filter((tp) => tp.isAutomatic).length;
  const o = total - a;
  return { total, a, o, open: openCount };
}

/**
 * Find suffixes present in next but not in prev.
 */
export function newSuffixes(prev: TP[], next: TP[]): string[] {
  const prevSuffixes = new Set(prev.map((tp) => suffixOf(tp.tpKey)));
  return next
    .map((tp) => suffixOf(tp.tpKey))
    .filter((suffix) => !prevSuffixes.has(suffix));
}

/**
 * Build a tree structure from TPs.
 * Roots are TPs with parentTpKey == null.
 * Children are nested by parentTpKey and preserve backend array order.
 */
export function buildTree(tps: TP[]): TreeNode[] {
  // Create a map of children by parentTpKey
  const childrenByParent = new Map<string | null, TP[]>();

  for (const tp of tps) {
    const parentKey = tp.parentTpKey;
    if (!childrenByParent.has(parentKey)) {
      childrenByParent.set(parentKey, []);
    }
    childrenByParent.get(parentKey)!.push(tp);
  }

  // Build tree nodes recursively
  function buildNode(tp: TP): TreeNode {
    const children = (childrenByParent.get(tp.tpKey) || []).map((child) => buildNode(child));
    return { tp, children };
  }

  // Get roots (parentTpKey == null) and build their subtrees
  const roots = childrenByParent.get(null) || [];
  return roots.map((root) => buildNode(root));
}
