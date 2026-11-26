import { useState, useEffect } from 'react';
import { Bar, BusyIndicator, Button, Dialog, List, ListItemStandard, MessageStrip, Text } from '@ui5/webcomponents-react';
import ButtonDesign from '@ui5/webcomponents/dist/types/ButtonDesign.js';
import MessageStripDesign from '@ui5/webcomponents/dist/types/MessageStripDesign.js';
import ListSelectionMode from '@ui5/webcomponents/dist/types/ListSelectionMode.js';
import { t } from '@tpw/shared/src/i18n/index';
import { WizardApi } from '@tpw/shared/src/api/client';
import type { TP } from '@tpw/shared/src/api/types';

interface AddTpDialogProps {
  open: boolean;
  sessionId: string;
  onClose: () => void;
}

export default function AddTpDialog({ open, sessionId, onClose }: AddTpDialogProps) {
  const [candidates, setCandidates] = useState<TP[]>([]);
  const [forlaLabels, setForlaLabels] = useState<Map<string, string>>(new Map());
  const [selectedTpKey, setSelectedTpKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSelectedTpKey(null);
    setErrorMsg(null);
    setLoading(true);

    Promise.all([
      WizardApi.optionaleTPs(sessionId),
      WizardApi.loadForlaLabels(),
    ])
      .then(([tps, labels]) => {
        // Only TPs where isAutomatic === false (optional TPs driven by JaNein answers)
        setCandidates(tps.filter((tp) => !tp.isAutomatic));
        setForlaLabels(labels);
      })
      .catch((err) => {
        const msg = err instanceof Error ? err.message : String(err);
        setErrorMsg(msg);
      })
      .finally(() => setLoading(false));
  }, [open, sessionId]);

  const handleHinzufuegen = () => {
    // Stub: the full implementation requires fetching the questionId from the TP's
    // condition via erklaereTP / Regeln OData endpoint. This is deferred to Task 8.
    // For now, log the limitation. The dialog structure and empty-list safety are confirmed.
    console.warn(
      '[AddTpDialog] Hinzufügen stub: questionId resolution not yet implemented for tpKey=',
      selectedTpKey
    );
    onClose();
  };

  return (
    <Dialog
      open={open}
      headerText={t('approver.addDialogTitle')}
      style={{ width: '560px' }}
      onClose={onClose}
      footer={
        <Bar
          design="Footer"
          startContent={
            <Button
              design={ButtonDesign.Emphasized}
              disabled={!selectedTpKey}
              onClick={handleHinzufuegen}
            >
              {t('approver.add')}
            </Button>
          }
          endContent={
            <Button design={ButtonDesign.Transparent} onClick={onClose}>
              {t('common.cancel')}
            </Button>
          }
        />
      }
    >
      <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
        <Text>{t('approver.addDialogText')}</Text>
        {errorMsg && (
          <MessageStrip design={MessageStripDesign.Negative} hideCloseButton>
            {errorMsg}
          </MessageStrip>
        )}
        {loading && <BusyIndicator active size="S" delay={0} />}
        {!loading && (
          <List
            selectionMode={ListSelectionMode.SingleStart}
            onSelectionChange={(e) => {
              const item = (e.detail as { selectedItems: HTMLElement[] }).selectedItems[0];
              setSelectedTpKey(item ? (item.dataset.tpKey ?? null) : null);
            }}
          >
            {candidates.map((tp) => {
              const label = forlaLabels.get(tp.muster) ?? tp.muster;
              return (
                <ListItemStandard
                  key={tp.tpKey}
                  data-tp-key={tp.tpKey}
                  description={t('approver.addCandidateDesc', {
                    frage: tp.tpLabel,
                    eltern: tp.parentTpKey ?? '—',
                  })}
                  additionalText={t('approver.ruleNr', { nr: tp.regel ?? '—' })}
                >
                  {label}
                </ListItemStandard>
              );
            })}
          </List>
        )}
      </div>
    </Dialog>
  );
}
