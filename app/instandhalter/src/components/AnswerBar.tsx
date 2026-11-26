import { useEffect, useState } from 'react';
import { Button, CheckBox } from '@ui5/webcomponents-react';
import ButtonDesign from '@ui5/webcomponents/dist/types/ButtonDesign.js';
import { WizardApi } from '@tpw/shared/src/api/client';
import { t } from '@tpw/shared/src/i18n/index';
import type { Question } from '@tpw/shared/src/api/types';

interface AnswerBarProps {
  question: Question;
  onSubmit: (value: string, source: string) => void;
}

const MENGE_VALS = ['0', '1', '2', '3', '4', '5'];

export default function AnswerBar({ question, onSubmit }: AnswerBarProps) {
  const [vorgabe, setVorgabe] = useState<string | null>(null);
  const [forlaLabels, setForlaLabels] = useState<Map<string, string>>(new Map());
  const [selected, setSelected] = useState<Set<string>>(new Set());

  useEffect(() => {
    setSelected(new Set());
    WizardApi.loadEingaben().then((map) => {
      const entry = map.get(question.id);
      setVorgabe(entry?.vorgabe ?? null);
    });
    if (question.answerType === 'Einbauorte') {
      WizardApi.loadForlaLabels().then(setForlaLabels);
    }
  }, [question.id, question.answerType]);

  const { answerType, options } = question;

  if (answerType === 'JaNein') {
    return (
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {['Ja', 'Nein'].map((v) => (
          <Button
            key={v}
            design={vorgabe === v ? ButtonDesign.Emphasized : ButtonDesign.Default}
            onClick={() => onSubmit(v, vorgabe === v ? 'agent-default' : 'human-confirmed')}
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
            design={vorgabe === v ? ButtonDesign.Emphasized : ButtonDesign.Default}
            onClick={() => onSubmit(v, vorgabe === v ? 'agent-default' : 'human-confirmed')}
          >
            {v}
          </Button>
        ))}
      </div>
    );
  }

  if (answerType === 'Menge') {
    return (
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {MENGE_VALS.map((v) => (
          <Button
            key={v}
            design={vorgabe === v ? ButtonDesign.Emphasized : ButtonDesign.Default}
            onClick={() => onSubmit(v, vorgabe === v ? 'agent-default' : 'human-confirmed')}
          >
            {v}
          </Button>
        ))}
      </div>
    );
  }

  if (answerType === 'Einbauorte') {
    const count = selected.size;

    const toggleOption = (opt: string) => {
      setSelected((prev) => {
        const next = new Set(prev);
        if (next.has(opt)) next.delete(opt);
        else next.add(opt);
        return next;
      });
    };

    const handleTakeSelection = () => {
      onSubmit([...selected].join(';'), 'human-confirmed');
      // Selection is NOT cleared here — the useEffect on question.id resets it on success
      // (when the question advances). On BackendError the question stays and the user
      // keeps their ticks to retry.
    };

    const handleNone = () => {
      onSubmit('', 'human-confirmed');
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
              checked={selected.has(opt)}
              onChange={() => toggleOption(opt)}
            />
          ))}
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <Button onClick={handleNone}>{t('common.none')}</Button>
          <Button design={ButtonDesign.Emphasized} onClick={handleTakeSelection}>
            {t('instandhalter.takeSelection', { count })}
          </Button>
        </div>
      </div>
    );
  }

  // Zahl and Text: show a Vorgabe button if one is defined, otherwise no buttons
  if (vorgabe) {
    return (
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', padding: '0 16px 8px' }}>
        <Button
          design={ButtonDesign.Emphasized}
          onClick={() => onSubmit(vorgabe, 'agent-default')}
        >
          {t('instandhalter.defaultHint', { value: vorgabe })}
        </Button>
      </div>
    );
  }
  return null;
}
