import { Button, Input, Label, Option, Select } from '@ui5/webcomponents-react';
import ButtonDesign from '@ui5/webcomponents/dist/types/ButtonDesign.js';
import { t } from '@tpw/shared/src/i18n/index';
import '@ui5/webcomponents-icons/dist/add.js';

interface StartFormProps {
  onSubmit?: () => void;
}

export default function StartForm({ onSubmit }: StartFormProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '12px',
        }}
      >
        <div>
          <Label for="ds100" required showColon>
            {t('instandhalter.labelDs100')}
          </Label>
          <Input
            id="ds100"
            accessibleName={t('instandhalter.labelDs100')}
            style={{ width: '100%' }}
          />
        </div>
        <div>
          <Label for="switch-nr" required showColon>
            {t('instandhalter.labelSwitchNumber')}
          </Label>
          <Input
            id="switch-nr"
            accessibleName={t('instandhalter.labelSwitchNumber')}
            style={{ width: '100%' }}
          />
        </div>
      </div>
      <div>
        <Label for="basic-form">{t('instandhalter.labelBasicForm')}</Label>
        <Select id="basic-form" style={{ width: '100%' }}>
          <Option value="EWR" selected>
            {t('instandhalter.optEWR')}
          </Option>
          <Option value="EWL">{t('instandhalter.optEWL')}</Option>
        </Select>
      </div>
      <Button
        design={ButtonDesign.Emphasized}
        icon="add"
        accessibleName={t('instandhalter.create')}
        tooltip={t('instandhalter.create')}
        style={{ marginTop: '4px' }}
        onClick={onSubmit}
      >
        {t('instandhalter.create')}
      </Button>
    </div>
  );
}
