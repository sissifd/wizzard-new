import { Tree, TreeItem } from '@ui5/webcomponents-react';
import { buildTree, rootKey, suffixOf } from '@tpw/shared/src/domain/tp';
import { t } from '@tpw/shared/src/i18n/index';
import type { TP, TreeNode } from '@tpw/shared/src/api/types';
import '@ui5/webcomponents-icons/dist/machine.js';
import '@ui5/webcomponents-icons/dist/org-chart.js';
import '@ui5/webcomponents-icons/dist/wrench.js';

interface TpTreeProps {
  tps: TP[];
  ds100: string;
  switchNumber: string;
  prevTpKeys?: Set<string>;
}

function renderNode(node: TreeNode, prevTpKeys: Set<string> | undefined): React.ReactElement {
  const { tp, children } = node;
  const suffix = suffixOf(tp.tpKey);
  const text = `${suffix} · ${tp.tpLabel}`;
  const icon = tp.level === 0 ? 'org-chart' : 'wrench';
  const expanded = tp.level <= 1;

  const isNew = !!prevTpKeys?.size && !prevTpKeys.has(tp.tpKey);
  const additionalText = isNew
    ? tp.isAutomatic ? t('common.tagNewA') : t('common.tagNewO')
    : tp.isAutomatic ? t('common.tagA') : t('common.tagO');
  const additionalTextState: 'Positive' | 'None' | 'Information' = isNew
    ? 'Positive'
    : tp.isAutomatic
      ? 'None'
      : 'Information';

  return (
    <TreeItem
      key={tp.tpKey}
      icon={icon}
      text={text}
      expanded={expanded}
      additionalText={additionalText}
      additionalTextState={additionalTextState}
    >
      {children.map((child) => renderNode(child, prevTpKeys))}
    </TreeItem>
  );
}

export default function TpTree({ tps, ds100, switchNumber, prevTpKeys }: TpTreeProps) {
  const rk = rootKey(ds100, switchNumber);
  const rootText = `${rk} · ${t('common.rootLabel')}`;
  const roots = buildTree(tps);

  return (
    <Tree accessibleName="TP-Struktur">
      <TreeItem icon="machine" text={rootText} expanded>
        {roots.map((node) => renderNode(node, prevTpKeys))}
      </TreeItem>
    </Tree>
  );
}
