import { Button, Input, Label, Option, Select } from '@ui5/webcomponents-react';
import ButtonDesign from '@ui5/webcomponents/dist/types/ButtonDesign.js';
import { t } from '@tpw/shared/src/i18n/index';
import '@ui5/webcomponents-icons/dist/add.js';

const BASIC_FORMS = ['A', 'B', 'C', 'DKW', 'EKW'];

interface StartFormProps {
  onSubmit?: () => void;
}

export default function StartForm({ onSubmit }: StartFormProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      <div>
        <Label for="ds100" required>
          {t('instandhalter.labelDs100')}
        </Label>
        <Input
          id="ds100"
          accessibleName={t('instandhalter.labelDs100')}
          style={{ width: '100%' }}
        />
      </div>
      <div>
        <Label for="switch-nr" required>
          {t('instandhalter.labelSwitchNumber')}
        </Label>
        <Input
          id="switch-nr"
          accessibleName={t('instandhalter.labelSwitchNumber')}
          style={{ width: '100%' }}
        />
      </div>
      <div>
        <Label for="basic-form">{t('instandhalter.labelBasicForm')}</Label>
        <Select id="basic-form" style={{ width: '100%' }}>
          {BASIC_FORMS.map((form) => (
            <Option key={form} value={form}>
              {form}
            </Option>
          ))}
        </Select>
      </div>
      <Button
        design={ButtonDesign.Emphasized}
        icon="add"
        style={{ marginTop: '4px' }}
        onClick={onSubmit}
      >
        {t('instandhalter.create')}
      </Button>
    </div>
  );
}
