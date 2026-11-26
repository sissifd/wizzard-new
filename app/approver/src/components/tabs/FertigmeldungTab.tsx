import { useState } from 'react';
import {
  Button,
  FileUploader,
  Icon,
  Label,
  MessageStrip,
  Toast,
} from '@ui5/webcomponents-react';
import ButtonDesign from '@ui5/webcomponents/dist/types/ButtonDesign.js';
import MessageStripDesign from '@ui5/webcomponents/dist/types/MessageStripDesign.js';
import '@ui5/webcomponents-icons/dist/pdf-attachment.js';
import '@ui5/webcomponents-icons/dist/ai.js';
import { t } from '@tpw/shared/src/i18n/index';
import { ProgressDialog } from '@tpw/shared/src/ui/ProgressDialog';
import type { ProgressStep } from '@tpw/shared/src/ui/ProgressDialog';

const cardStyle: React.CSSProperties = {
  background: 'var(--sapGroup_ContentBackground)',
  border: '1px solid var(--sapGroup_TitleBorderColor)',
  borderRadius: '12px',
  overflow: 'hidden',
  marginTop: '12px',
  padding: '14px 16px',
};

// Build-time constant: Vite replaces import.meta.env.VITE_FEATURE_FERTIGMELDUNG at build time.
// When VITE_FEATURE_FERTIGMELDUNG is not '1', esbuild DCE eliminates the flag=true branch.
const FERTIGMELDUNG_ENABLED = import.meta.env.VITE_FEATURE_FERTIGMELDUNG === '1';

function buildDocSteps(): ProgressStep[] {
  return [
    { text: t('approver.stepDocExtract'), tech: t('approver.stepDocExtractTech'), state: 'pending' },
    { text: t('approver.stepDocAnalyse'), tech: t('approver.stepDocAnalyseTech', { count: 0 }), state: 'pending' },
    { text: t('approver.stepDocCompare'), tech: t('approver.stepDocCompareTech'), state: 'pending' },
    { text: t('approver.stepDocApply'), tech: t('approver.stepDocApplyTech'), state: 'pending' },
  ];
}

function delay(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

export default function FertigmeldungTab() {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [progressOpen, setProgressOpen] = useState(false);
  const [steps, setSteps] = useState<ProgressStep[]>([]);
  const [toastOpen, setToastOpen] = useState(false);

  if (!FERTIGMELDUNG_ENABLED) {
    return (
      <div style={cardStyle}>
        <MessageStrip design={MessageStripDesign.Information} hideCloseButton>
          {t('approver.fertigmeldungStub')}
        </MessageStrip>
      </div>
    );
  }

  async function handleExtract() {
    const freshSteps = buildDocSteps();
    setSteps(freshSteps);
    setProgressOpen(true);

    for (let i = 0; i < freshSteps.length; i++) {
      setSteps((prev) => prev.map((s, idx) => (idx === i ? { ...s, state: 'running' } : s)));
      await delay(600);
      setSteps((prev) => prev.map((s, idx) => (idx === i ? { ...s, state: 'done' } : s)));
    }
  }

  return (
    <div style={cardStyle}>
      <p style={{ margin: '0 0 12px', fontSize: '14px', color: 'var(--sapTextColor)' }}>
        {t('approver.docIntro')}
      </p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <Label>{t('approver.pdfLabel')}</Label>
        <FileUploader
          accept=".pdf"
          placeholder={t('approver.pdfPlaceholder')}
          onChange={(e) => {
            // FileUploaderDomRef wraps a hidden input; files list is on the target
            const files = (e.target as unknown as HTMLInputElement).files;
            setSelectedFile(files?.[0] ?? null);
          }}
        />
        {selectedFile && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px',
              background: 'var(--sapInfobar_Background)',
              borderRadius: '8px',
            }}
          >
            <Icon name="pdf-attachment" />
            <span style={{ flex: 1, fontSize: '14px' }}>{selectedFile.name}</span>
            <Button design={ButtonDesign.Emphasized} icon="ai" onClick={handleExtract}>
              {t('approver.extractAndCompare')}
            </Button>
          </div>
        )}
      </div>

      <ProgressDialog
        open={progressOpen}
        title={t('approver.runDoc')}
        steps={steps}
        onClose={() => {
          setProgressOpen(false);
          setToastOpen(true);
        }}
      />

      <Toast open={toastOpen} onClose={() => setToastOpen(false)}>
        {t('approver.runDoc')}
      </Toast>
    </div>
  );
}
