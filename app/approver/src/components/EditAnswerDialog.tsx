import { useEffect, useRef, useState } from 'react';
import {
  Bar,
  Button,
  CheckBox,
  Dialog,
  Input,
  Label,
  MessageStrip,
  Text,
} from '@ui5/webcomponents-react';
import ButtonDesign from '@ui5/webcomponents/dist/types/ButtonDesign.js';
import MessageStripDesign from '@ui5/webcomponents/dist/types/MessageStripDesign.js';
import type { InputDomRef } from '@ui5/webcomponents-react';
import { ApproveApi } from '@tpw/shared/src/api/approve-client';
import { WizardApi } from '@tpw/shared/src/api/client';
import { BackendError } from '@tpw/shared/src/api/errors';
import { t } from '@tpw/shared/src/i18n/index';
import type { SessionAnswer, TP } from '@tpw/shared/src/api/types';
import type { Action } from '../state';

interface EditAnswerDialogProps {
  answer: SessionAnswer;
  sessionId: string;
  dispatch: React.Dispatch<Action>;
  onClose: () => void;
  onSuccess: (message: string) => void;
}

type AnswerType = 'JaNein' | 'Auswahl' | 'Menge' | 'Zahl' | 'Text' | 'Einbauorte';

const MENGE_VALS = ['0', '1', '2', '3', '4', '5'];

function deltaTps(prevTps: TP[], newTps: TP[]): string {
  const diff = newTps.length - prevTps.length;
  if (diff === 0) return t('approver.deltaNone');
  const sign = diff > 0 ? '+' : '-';
  return t('approver.deltaTps', { sign, count: Math.abs(diff) });
}

export default function EditAnswerDialog({ answer, sessionId, dispatch, onClose, onSuccess }: EditAnswerDialogProps) {
  const [answerType, setAnswerType] = useState<AnswerType>('Text');
  const [options, setOptions] = useState<string[]>([]);
  const [forlaLabels, setForlaLabels] = useState<Map<string, string>>(new Map());
  const [selected, setSelected] = useState<string>(answer.answer ?? '');
  const [einbauSelected, setEinbauSelected] = useState<Set<string>>(
    new Set((answer.answer ?? '').split(';').filter(Boolean))
  );
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const inputRef = useRef<InputDomRef>(null);

  useEffect(() => {
    WizardApi.loadEingaben().then((map) => {
      const entry = map.get(answer.questionId);
      if (!entry) return;
      const typ = (entry.typ ?? 'Text') as AnswerType;
      setAnswerType(typ);
      if (typ === 'Auswahl' || typ === 'Menge') {
        setOptions((entry.werte ?? '').split(';').filter(Boolean));
      }
      if (typ === 'Einbauorte') {
        setOptions((entry.werte ?? '').split(';').filter(Boolean));
        WizardApi.loadForlaLabels().then(setForlaLabels);
      }
    });
  }, [answer.questionId]);

  const prevTpsRef = useRef<TP[]>([]);
  useEffect(() => {
    WizardApi.loadDerivedTPs(sessionId).then((tps) => {
      prevTpsRef.current = tps;
    });
  }, [sessionId]);

  const handleApply = async () => {
    let value: string;
    if (answerType === 'Einbauorte') {
      value = [...einbauSelected].join(';');
    } else if (answerType === 'Menge') {
      // Input value takes precedence over button selection (allows larger values)
      const inputVal = inputRef.current?.value ?? '';
      value = inputVal !== '' ? inputVal : selected;
    } else if (answerType === 'JaNein' || answerType === 'Auswahl') {
      value = selected;
    } else {
      value = inputRef.current?.value ?? '';
    }

    if (!value && answerType !== 'Einbauorte') {
      setErrorMsg(t('instandhalter.errEmpty'));
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    try {
      const result = await ApproveApi.updateAnswer(sessionId, answer.questionId, value, 'thomas-edited');
      const newTps = result.tpPreview;
      const newAnswers = await WizardApi.loadSessionAnswers(sessionId);
      const delta = deltaTps(prevTpsRef.current, newTps);
      dispatch({ type: 'ANSWERS_UPDATED', tps: newTps, answers: newAnswers });
      onSuccess(t('approver.toastEdited', { delta }));
    } catch (err) {
      if (err instanceof BackendError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg(String(err));
      }
    } finally {
      setLoading(false);
    }
  };

  const displayHerkunft = (() => {
    if (answer.source === 'thomas-edited') return t('herkunft.edited');
    if (answer.source === 'agent-default') return t('herkunft.Vorgabe');
    return t(`herkunft.${answer.herkunft}`) || answer.herkunft;
  })();

  const renderInputControls = () => {
    if (answerType === 'JaNein') {
      return (
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {['Ja', 'Nein'].map((v) => (
            <Button
              key={v}
              design={selected === v ? ButtonDesign.Emphasized : ButtonDesign.Default}
              onClick={() => setSelected(v)}
            >
              {v}
            </Button>
          ))}
        </div>
      );
    }

    if (answerType === 'Auswahl') {
      return (
        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          {options.map((v) => (
            <Button
              key={v}
              design={selected === v ? ButtonDesign.Emphasized : ButtonDesign.Default}
              onClick={() => setSelected(v)}
            >
              {v}
            </Button>
          ))}
        </div>
      );
    }

    if (answerType === 'Menge') {
      const displayOptions = options.length > 0 ? options : MENGE_VALS;
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {displayOptions.map((v) => (
              <Button
                key={v}
                design={selected === v ? ButtonDesign.Emphasized : ButtonDesign.Default}
                onClick={() => {
                  setSelected(v);
                  if (inputRef.current) inputRef.current.value = v;
                }}
              >
                {v}
              </Button>
            ))}
          </div>
          <Input
            ref={inputRef}
            value={answer.answer ?? ''}
            placeholder={t('instandhalter.phValue')}
          />
        </div>
      );
    }

    if (answerType === 'Einbauorte') {
      const toggleOption = (opt: string) => {
        setEinbauSelected((prev) => {
          const next = new Set(prev);
          if (next.has(opt)) next.delete(opt);
          else next.add(opt);
          return next;
        });
      };
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '4px',
              maxHeight: '150px',
              overflowY: 'auto',
            }}
          >
            {options.map((opt) => (
              <CheckBox
                key={opt}
                text={forlaLabels.get(opt) ?? opt}
                checked={einbauSelected.has(opt)}
                onChange={() => toggleOption(opt)}
              />
            ))}
          </div>
          <Button onClick={() => setEinbauSelected(new Set())}>{t('common.none')}</Button>
        </div>
      );
    }

    // Zahl and Text
    return (
      <Input
        ref={inputRef}
        value={selected}
        placeholder={t('instandhalter.phValue')}
      />
    );
  };

  return (
    <Dialog
      open
      headerText={t('approver.editDialogTitle')}
      style={{ width: '520px' }}
      footer={
        <Bar
          design="Footer"
          endContent={
            <>
              <Button
                design={ButtonDesign.Emphasized}
                onClick={() => void handleApply()}
                disabled={loading}
              >
                {t('approver.apply')}
              </Button>
              <Button design={ButtonDesign.Transparent} onClick={onClose}>
                {t('common.cancel')}
              </Button>
            </>
          }
        />
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', padding: '16px 0' }}>
        <Label>
          {answer.area} · {answer.questionId}
        </Label>
        <Text style={{ fontFamily: 'var(--sapFontBoldFamily)', fontSize: '14px' }}>
          {answer.questionText}
        </Text>
        <Text>
          {t('approver.editPrev', {
            value: answer.answer || t('common.noneValue'),
            herkunft: displayHerkunft,
            typ: answerType,
          })}
        </Text>
        {renderInputControls()}
        {errorMsg && (
          <MessageStrip design={MessageStripDesign.Negative} onClose={() => setErrorMsg(null)}>
            {errorMsg}
          </MessageStrip>
        )}
        <MessageStrip design={MessageStripDesign.Information} hideCloseButton>
          {t('approver.editRederive')}
        </MessageStrip>
      </div>
    </Dialog>
  );
}
