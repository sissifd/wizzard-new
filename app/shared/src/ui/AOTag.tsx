import { Tag } from '@ui5/webcomponents-react';
import TagDesign from '@ui5/webcomponents/dist/types/TagDesign.js';
import { t } from '@tpw/shared/src/i18n/index';

interface AOTagProps {
  automatic: boolean;
  isNew?: boolean;
}

export function AOTag({ automatic, isNew }: AOTagProps) {
  if (isNew) {
    return (
      <Tag design={TagDesign.Positive} hideStateIcon>
        {t(automatic ? 'common.tagNewA' : 'common.tagNewO')}
      </Tag>
    );
  }
  if (automatic) {
    return (
      <Tag design={TagDesign.Information} hideStateIcon>
        {t('common.tagA')}
      </Tag>
    );
  }
  return (
    <Tag design={TagDesign.Set2} colorScheme="6" hideStateIcon>
      {t('common.tagO')}
    </Tag>
  );
}
