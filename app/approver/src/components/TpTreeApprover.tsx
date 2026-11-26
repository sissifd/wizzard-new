import { Button, Tag, Tree, TreeItem, TreeItemCustom } from '@ui5/webcomponents-react';
import ButtonDesign from '@ui5/webcomponents/dist/types/ButtonDesign.js';
import TagDesign from '@ui5/webcomponents/dist/types/TagDesign.js';
import { buildTree, rootKey, suffixOf } from '@tpw/shared/src/domain/tp';
import { t } from '@tpw/shared/src/i18n/index';
import { AOTag } from '@tpw/shared/src/ui/AOTag';
import type { TP, TreeNode } from '@tpw/shared/src/api/types';
import type { Action } from '../state';
import '@ui5/webcomponents-icons/dist/machine.js';
import '@ui5/webcomponents-icons/dist/hint.js';

interface TpTreeApproverProps {
  tps: TP[];
  ds100: string;
  switchNumber: string;
  prevTpKeys: Set<string>;
  sessionId: string;
  dispatch: React.Dispatch<Action>;
}

const rowStyle: React.CSSProperties = {
  display: 'flex',
  gap: '8px',
  padding: '4px 8px 4px 0',
  width: '100%',
};

const leftColStyle: React.CSSProperties = {
  flex: 1,
  minWidth: 0,
  overflow: 'hidden',
};

const rightColStyle: React.CSSProperties = {
  display: 'flex',
  gap: '4px',
  alignItems: 'center',
  flexShrink: 0,
};

const metaStyle: React.CSSProperties = {
  fontSize: '12px',
  color: 'var(--sapContent_LabelColor)',
  margin: 0,
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
};

function renderNode(
  node: TreeNode,
  prevTpKeys: Set<string>,
  sessionId: string,
  dispatch: React.Dispatch<Action>
): React.ReactElement {
  const { tp, children } = node;
  const suffix = suffixOf(tp.tpKey);
  const isNew = prevTpKeys.size > 0 && !prevTpKeys.has(tp.tpKey);
  const isBold = tp.level === 0;
  const expanded = tp.level <= 1;

  const regelLabel = tp.regel !== null ? String(tp.regel) : '–';
  const explainTooltip = t('approver.explainTooltip', { regel: regelLabel });

  const content = (
    <div style={rowStyle}>
      <div style={leftColStyle}>
        <div
          style={{
            fontFamily: isBold ? 'var(--sapFontBoldFamily)' : undefined,
            color: 'var(--sapTextColor)',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {suffix} · {tp.tpLabel}
        </div>
        <p style={metaStyle}>
          {t('approver.tpMeta', {
            area: tp.area,
            posNr: tp.posNr,
            planergruppe: tp.planergruppe,
            regel: regelLabel,
          })}
        </p>
        <span style={{ display: 'block', marginTop: '3px', fontSize: '11px', fontFamily: 'monospace', color: 'var(--sapContent_LabelColor)', opacity: 0.8, userSelect: 'all', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {tp.tpKey}
        </span>
      </div>
      <div style={rightColStyle}>
        {isNew && (
          <Tag design={TagDesign.Positive} hideStateIcon>
            {t('common.tagNew')}
          </Tag>
        )}
        {/* klaerung tag: Task 8 — klaerung not on DerivedTP in increment 1 */}
        <AOTag automatic={tp.isAutomatic} />
        <Button
          icon="hint"
          design={ButtonDesign.Transparent}
          tooltip={explainTooltip}
          accessibleName={explainTooltip}
          onClick={(e) => {
            e.stopPropagation();
            dispatch({ type: 'EXPLAIN_TP', tpKey: tp.tpKey, sessionId });
          }}
        />
      </div>
    </div>
  );

  return (
    <TreeItemCustom key={tp.tpKey} expanded={expanded} content={content}>
      {children.map((child) => renderNode(child, prevTpKeys, sessionId, dispatch))}
    </TreeItemCustom>
  );
}

export default function TpTreeApprover({
  tps,
  ds100,
  switchNumber,
  prevTpKeys,
  sessionId,
  dispatch,
}: TpTreeApproverProps) {
  const rk = rootKey(ds100, switchNumber);
  const rootText = `${rk} · ${t('common.rootLabel')}`;
  const roots = buildTree(tps);

  return (
    <Tree accessibleName="TP-Struktur">
      <TreeItem icon="machine" text={rootText} expanded>
        {roots.map((node) => renderNode(node, prevTpKeys, sessionId, dispatch))}
      </TreeItem>
    </Tree>
  );
}
