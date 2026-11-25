import { useRef, useState } from 'react';
import { Button, Input, Label, Option, Select } from '@ui5/webcomponents-react';
import ButtonDesign from '@ui5/webcomponents/dist/types/ButtonDesign.js';
import type { InputDomRef, SelectDomRef, SelectPropTypes } from '@ui5/webcomponents-react';
import { t } from '@tpw/shared/src/i18n/index';
import { WizardApi } from '@tpw/shared/src/api/client';
import { rootKey } from '@tpw/shared/src/domain/tp';
import { BackendError } from '@tpw/shared/src/api/errors';
import type { SessionRow } from '@tpw/shared/src/api/types';
import type { AppAction } from '../state';
import '@ui5/webcomponents-icons/dist/add.js';

interface StartFormProps {
  dispatch: React.Dispatch<AppAction>;
}

export default function StartForm({ dispatch }: StartFormProps) {
  const ds100Ref = useRef<InputDomRef>(null);
  const switchNrRef = useRef<InputDomRef>(null);
  const selectRef = useRef<SelectDomRef>(null);
  const [loading, setLoading] = useState(false);

  const handleSelectChange: SelectPropTypes['onChange'] = (e) => {
    // Keep for future use; we read value from ref on submit
    void e;
  };

  const handleSubmit = async () => {
    // Read from shadow DOM input directly — the web component .value may lag
    // behind Playwright fill() which sets the shadow input without blur.
    const shadowDs100 = ds100Ref.current?.shadowRoot?.querySelector<HTMLInputElement>('input');
    const shadowSwitch = switchNrRef.current?.shadowRoot?.querySelector<HTMLInputElement>('input');
    const ds100 = (shadowDs100?.value ?? ds100Ref.current?.value ?? '').trim();
    const switchNumber = (shadowSwitch?.value ?? switchNrRef.current?.value ?? '').trim();
    // selectRef.current.value returns currently selected option's value
    const basicForm = selectRef.current?.value?.trim() ?? 'EWR';

    if (!ds100 || !switchNumber || !basicForm) {
      dispatch({
        type: 'ADD_MSG',
        payload: { kind: 'error', text: t('instandhalter.errRequiredHead') },
      });
      return;
    }

    setLoading(true);
    try {
      const { sessionId } = await WizardApi.createSession(ds100, switchNumber, basicForm);

      const [tps, question, openFields] = await Promise.all([
        WizardApi.getTPPreview(sessionId),
        WizardApi.getNextQuestion(sessionId),
        WizardApi.getOpenFields(sessionId),
      ]);

      const session: SessionRow = {
        sessionId,
        ds100,
        switchNumber,
        basicForm,
        status: 'open',
        derivedTPCount: tps.length,
        createdAt: new Date().toISOString(),
        submittedAt: null,
        approvedAt: null,
        reviewComment: null,
        createdBy: '',
      };

      const tpsAutomatic = tps.filter((tp) => tp.isAutomatic).length;
      const rk = rootKey(ds100, switchNumber);
      const createdMsg = t('instandhalter.created', { rootKey: rk, count: tpsAutomatic });

      dispatch({
        type: 'START_SESSION',
        payload: { session, tps, question, openFields, createdMsg },
      });
    } catch (err) {
      const message = err instanceof BackendError ? err.message : String(err);
      dispatch({ type: 'ADD_MSG', payload: { kind: 'error', text: message } });
    } finally {
      setLoading(false);
    }
  };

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
            ref={ds100Ref}
            accessibleName={t('instandhalter.labelDs100')}
            placeholder={t('instandhalter.phDs100')}
            style={{ width: '100%' }}
          />
        </div>
        <div>
          <Label for="switch-nr" required showColon>
            {t('instandhalter.labelSwitchNumber')}
          </Label>
          <Input
            id="switch-nr"
            ref={switchNrRef}
            accessibleName={t('instandhalter.labelSwitchNumber')}
            placeholder={t('instandhalter.phSwitchNumber')}
            style={{ width: '100%' }}
          />
        </div>
      </div>
      <div>
        <Label for="basic-form">{t('instandhalter.labelBasicForm')}</Label>
        <Select
          id="basic-form"
          ref={selectRef}
          data-testid="basicform-select"
          style={{ width: '100%' }}
          onChange={handleSelectChange}
        >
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
        onClick={handleSubmit}
        disabled={loading}
      >
        {t('instandhalter.create')}
      </Button>
    </div>
  );
}
