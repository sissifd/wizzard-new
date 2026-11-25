import { Tag } from '@ui5/webcomponents-react';
import TagDesign from '@ui5/webcomponents/dist/types/TagDesign.js';
import { t } from '@tpw/shared/src/i18n/index';

interface AOTagProps {
  automatic: boolean;
  isNew?: boolean;
  'data-testid'?: string;
}

export function AOTag({ automatic, isNew, ...rest }: AOTagProps) {
  if (isNew) {
    return (
      <Tag design={TagDesign.Positive} hideStateIcon {...rest}>
        {t(automatic ? 'common.tagNewA' : 'common.tagNewO')}
      </Tag>
    );
  }
  if (automatic) {
    return (
      <Tag design={TagDesign.Information} hideStateIcon {...rest}>
        {t('common.tagA')}
      </Tag>
    );
  }
  return (
    <Tag design={TagDesign.Set2} colorScheme="6" hideStateIcon {...rest}>
      {t('common.tagO')}
    </Tag>
  );
}
