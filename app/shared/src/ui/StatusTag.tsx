import { Tag } from '@ui5/webcomponents-react';
import TagDesign from '@ui5/webcomponents/dist/types/TagDesign.js';
import { t } from '@tpw/shared/src/i18n/index';

export type UIStatus =
  | 'draft'
  | 'open'
  | 'ready'
  | 'rejected'
  | 'submitted'
  | 'editing'
  | 'approved'
  | 'created'
  | 'failed'
  | 'inReview'
  | 'needsFix';

interface StatusTagProps {
  status: UIStatus;
  'data-testid'?: string;
}

const designMap: Record<UIStatus, TagDesign> = {
  draft: TagDesign.Neutral,
  open: TagDesign.Information,
  ready: TagDesign.Positive,
  rejected: TagDesign.Negative,
  submitted: TagDesign.Information,
  editing: TagDesign.Critical,
  approved: TagDesign.Positive,
  created: TagDesign.Positive,
  failed: TagDesign.Negative,
  inReview: TagDesign.Information,
  needsFix: TagDesign.Negative,
};

export function StatusTag({ status, 'data-testid': testId }: StatusTagProps) {
  return (
    <Tag design={designMap[status]}>
      {/* inner span holds testid so toHaveText sees only the status text, not shadow-DOM noise */}
      <span data-testid={testId}>{t(`status.${status}`)}</span>
    </Tag>
  );
}
