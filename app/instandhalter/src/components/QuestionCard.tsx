import { useEffect, useState } from 'react';
import { Tag } from '@ui5/webcomponents-react';
import TagDesign from '@ui5/webcomponents/dist/types/TagDesign.js';
import { ChatBubble } from '@tpw/shared/src/ui/ChatBubble';
import { WizardApi } from '@tpw/shared/src/api/client';
import { t } from '@tpw/shared/src/i18n/index';
import type { Question } from '@tpw/shared/src/api/types';

interface QuestionCardProps {
  question: Question;
}

export default function QuestionCard({ question }: QuestionCardProps) {
  const [vorgabe, setVorgabe] = useState<string | null>(null);

  useEffect(() => {
    WizardApi.loadEingaben().then((map) => {
      const entry = map.get(question.id);
      setVorgabe(entry?.vorgabe ?? null);
    });
  }, [question.id]);

  return (
    <ChatBubble kind="bot">
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
          <Tag design={TagDesign.Set2} colorScheme="7" hideStateIcon>
            {question.areaName}
          </Tag>
          {question.required ? (
            <Tag design={TagDesign.Information}>
              {t('instandhalter.tagRequired')}
            </Tag>
          ) : (
            <Tag design={TagDesign.Set2} colorScheme="2">
              {t('instandhalter.tagMasterData')}
            </Tag>
          )}
        </div>
        <p style={{ fontSize: '15px', margin: 0, color: 'var(--sapTextColor)' }}>
          {question.text}
        </p>
        {vorgabe !== null && (
          <p
            style={{
              fontSize: '12px',
              margin: 0,
              color: 'var(--sapContent_LabelColor)',
            }}
          >
            {t('instandhalter.defaultHint', { value: vorgabe })}
          </p>
        )}
      </div>
    </ChatBubble>
  );
}
