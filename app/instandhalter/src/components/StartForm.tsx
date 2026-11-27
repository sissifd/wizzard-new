import { useRef, useState } from 'react';
import { Button, Input, Label, Option, Select } from '@ui5/webcomponents-react';
import ButtonDesign from '@ui5/webcomponents/dist/types/ButtonDesign.js';
import type { SelectDomRef } from '@ui5/webcomponents-react';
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
  // Controlled state for text inputs.
  // Playwright's fill() triggers native input events on the shadow input, which the
  // UI5 web component re-dispatches as a custom `input` event — React picks it up
  // via onInput, so e.target.value is always current when the button is clicked.
  const [ds100, setDs100] = useState('');
  const [switchNr, setSwitchNr] = useState('');
  // Ref for Select: SelectDomRef.value returns the selected option value directly.
  const selectRef = useRef<SelectDomRef>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    const basicForm = selectRef.current?.value?.trim() ?? 'EWR';

    if (!ds100.trim() || !switchNr.trim() || !basicForm) {
      dispatch({
        type: 'ADD_MSG',
        payload: { kind: 'error', text: t('instandhalter.errRequiredHead') },
      });
      return;
    }

    setLoading(true);
    try {
      const { sessionId } = await WizardApi.createSession(ds100.trim(), switchNr.trim(), basicForm);

      const [tps, question, openFields] = await Promise.all([
        WizardApi.getTPPreview(sessionId),
        WizardApi.getNextQuestion(sessionId),
        WizardApi.getOpenFields(sessionId),
      ]);

      const session: SessionRow = {
        sessionId,
        ds100: ds100.trim(),
        switchNumber: switchNr.trim(),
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
      const rk = rootKey(ds100.trim(), switchNr.trim());
      const createdMsg = t('instandhalter.created', { rootKey: rk, count: tpsAutomatic });

      // Load Vorgabe for the first question
      let questionVorgabe: string | null = null;
      if (question) {
        try {
          const map = await WizardApi.loadEingaben();
          questionVorgabe = map.get(question.id)?.vorgabe ?? null;
        } catch { /* non-fatal */ }
      }

      dispatch({
        type: 'START_SESSION',
        payload: { session, tps, question, openFields, createdMsg, questionVorgabe },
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
            accessibleName={t('instandhalter.labelDs100')}
            placeholder={t('instandhalter.phDs100')}
            value={ds100}
            onInput={(e) => setDs100(e.target.value)}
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
            placeholder={t('instandhalter.phSwitchNumber')}
            value={switchNr}
            onInput={(e) => setSwitchNr(e.target.value)}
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
