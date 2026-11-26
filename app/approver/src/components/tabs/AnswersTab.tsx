import { useState } from 'react';
import { Button, List, ListItemCustom, ListItemGroup, Tag, Toast } from '@ui5/webcomponents-react';
import ButtonDesign from '@ui5/webcomponents/dist/types/ButtonDesign.js';
import TagDesign from '@ui5/webcomponents/dist/types/TagDesign.js';
import { t } from '@tpw/shared/src/i18n/index';
import type { SessionAnswer, Vollstaendigkeit } from '@tpw/shared/src/api/types';
import type { Action } from '../../state';
import EditAnswerDialog from '../EditAnswerDialog';
import '@ui5/webcomponents-icons/dist/edit.js';

interface AnswersTabProps {
  answers: SessionAnswer[];
  vollstaendigkeit: Vollstaendigkeit | null;
  sessionId: string;
  sessionStatus: string;
  dispatch: React.Dispatch<Action>;
}

type HerkunftKey = 'Vorgabe' | 'Dokument' | 'Manuell' | 'edited' | 'Bestand' | 'Stammdaten' | 'Regel' | 'open';

function herkunftKey(answer: SessionAnswer): HerkunftKey {
  if (answer.source === 'thomas-edited') return 'edited';
  if (answer.source === 'agent-default') return 'Vorgabe';
  if (answer.herkunft === 'Dokument') return 'Dokument';
  if (answer.herkunft === 'Bestand') return 'Bestand';
  if (answer.herkunft === 'Stammdaten') return 'Stammdaten';
  if (answer.herkunft === 'Regel') return 'Regel';
  return 'Manuell';
}

const herkunftDesignMap: Record<HerkunftKey, TagDesign> = {
  Vorgabe: TagDesign.Information,
  Dokument: TagDesign.Positive,
  Manuell: TagDesign.Neutral,
  edited: TagDesign.Neutral,
  Bestand: TagDesign.Set1,
  Stammdaten: TagDesign.Set1,
  Regel: TagDesign.Set1,
  open: TagDesign.Negative,
};

function displayValue(answer: SessionAnswer): string {
  if (!answer.answer || answer.answer.trim() === '') return t('common.noneValue');
  if (answer.answer.includes(';')) {
    return answer.answer
      .split(';')
      .filter(Boolean)
      .join(', ');
  }
  return answer.answer;
}

function subLine(answer: SessionAnswer): string {
  let line = answer.questionId;
  if (answer.beleg) line += ` · ${answer.beleg}`;
  if (answer.agentProposal) line += ` · ${t('approver.prevValue', { value: answer.agentProposal })}`;
  return line;
}

const cardStyle: React.CSSProperties = {
  background: 'var(--sapGroup_ContentBackground)',
  border: '1px solid var(--sapGroup_TitleBorderColor)',
  borderRadius: '12px',
  overflow: 'hidden',
  marginTop: '12px',
};

const rowStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: '12px',
  padding: '8px 0',
  width: '100%',
};

const leftStyle: React.CSSProperties = {
  flex: 1,
  minWidth: 0,
};

const questionTextStyle: React.CSSProperties = {
  fontSize: '14px',
  color: 'var(--sapTextColor)',
  margin: 0,
};

const metaStyle: React.CSSProperties = {
  fontSize: '12px',
  color: 'var(--sapContent_LabelColor)',
  margin: '2px 0 0',
};

const valueStyle: React.CSSProperties = {
  fontFamily: 'var(--sapFontBoldFamily)',
  textAlign: 'right',
  maxWidth: '200px',
  wordBreak: 'break-word',
  flexShrink: 0,
};

const tagAreaStyle: React.CSSProperties = {
  flexShrink: 0,
};

export default function AnswersTab({ answers, vollstaendigkeit, sessionId, sessionStatus, dispatch }: AnswersTabProps) {
  const [editTarget, setEditTarget] = useState<SessionAnswer | null>(null);
  const [toastOpen, setToastOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState('');

  const fehlende = vollstaendigkeit?.fehlendePflicht ?? [];

  // Deduplicate by questionId (keep last — most recent updateAnswer wins)
  const deduped = Array.from(
    new Map(answers.map((a) => [a.questionId, a])).values()
  );

  // Build area groups preserving catalog order (order of first appearance in answers array)
  const areaOrder: string[] = [];
  const byArea = new Map<string, SessionAnswer[]>();
  for (const answer of deduped) {
    if (!byArea.has(answer.area)) {
      areaOrder.push(answer.area);
      byArea.set(answer.area, []);
    }
    byArea.get(answer.area)!.push(answer);
  }

  return (
    <>
      <div style={cardStyle}>
        <List separators="None">
          {fehlende.length > 0 && (
            <ListItemGroup headerText={t('approver.groupMissing', { count: fehlende.length })}>
              {fehlende.map((f) => (
                <ListItemCustom key={f.id}>
                  <div style={rowStyle}>
                    <div style={leftStyle}>
                      <p style={questionTextStyle}>{f.frage}</p>
                      <p style={metaStyle}>{f.id}</p>
                    </div>
                    <div style={valueStyle}>{t('common.missing')}</div>
                    <div style={tagAreaStyle}>
                      <Tag design={TagDesign.Negative} hideStateIcon>
                        {t('herkunft.open')}
                      </Tag>
                    </div>
                  </div>
                </ListItemCustom>
              ))}
            </ListItemGroup>
          )}
          {areaOrder.map((area) => (
            <ListItemGroup key={area} headerText={area}>
              {byArea.get(area)!.map((answer) => {
                const hk = herkunftKey(answer);
                return (
                  <ListItemCustom key={answer.questionId}>
                    <div style={rowStyle}>
                      <div style={leftStyle}>
                        <p style={questionTextStyle}>{answer.questionText}</p>
                        <p style={metaStyle}>{subLine(answer)}</p>
                      </div>
                      <div style={valueStyle}>{displayValue(answer)}</div>
                      <div style={tagAreaStyle}>
                        <Tag design={herkunftDesignMap[hk]} hideStateIcon>
                          {t(`herkunft.${hk}`)}
                        </Tag>
                      </div>
                      {(sessionStatus === 'submitted' || sessionStatus === 'editing') && (
                        <Button
                          icon="edit"
                          design={ButtonDesign.Transparent}
                          accessibleName={t('approver.editAnswer')}
                          tooltip={t('approver.editAnswer')}
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditTarget(answer);
                          }}
                        />
                      )}
                    </div>
                  </ListItemCustom>
                );
              })}
            </ListItemGroup>
          ))}
        </List>
      </div>

      {editTarget && (
        <EditAnswerDialog
          answer={editTarget}
          sessionId={sessionId}
          dispatch={dispatch}
          onClose={() => setEditTarget(null)}
          onSuccess={(msg) => {
            setEditTarget(null);
            setToastMessage(msg);
            setToastOpen(true);
          }}
        />
      )}
      <Toast open={toastOpen} onClose={() => setToastOpen(false)}>
        {toastMessage}
      </Toast>
    </>
  );
}
