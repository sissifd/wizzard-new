import React from 'react';
import { MessageStrip } from '@ui5/webcomponents-react';
import MessageStripDesign from '@ui5/webcomponents/dist/types/MessageStripDesign.js';
import { t } from '@tpw/shared/src/i18n/index';

const cardStyle: React.CSSProperties = {
  background: 'var(--sapGroup_ContentBackground)',
  border: '1px solid var(--sapGroup_TitleBorderColor)',
  borderRadius: '12px',
  overflow: 'hidden',
  marginTop: '12px',
  padding: '14px 16px',
};

// Build-time constant: Vite replaces import.meta.env.VITE_FEATURE_FERTIGMELDUNG at build time.
// When false, the dynamic import() below is dead code and Rollup omits FertigmeldungFull.tsx
// (and its FileUploader import) from the bundle entirely.
const FERTIGMELDUNG_ENABLED = import.meta.env.VITE_FEATURE_FERTIGMELDUNG === '1';

// Dynamic import ensures FertigmeldungFull.tsx (which imports FileUploader) is a separate
// chunk that Rollup only includes when FERTIGMELDUNG_ENABLED is true at build time.
const FertigmeldungFull = FERTIGMELDUNG_ENABLED
  ? React.lazy(() => import('./FertigmeldungFull'))
  : null;

export default function FertigmeldungTab() {
  if (!FERTIGMELDUNG_ENABLED || !FertigmeldungFull) {
    return (
      <div style={cardStyle}>
        <MessageStrip design={MessageStripDesign.Information} hideCloseButton>
          {t('approver.fertigmeldungStub')}
        </MessageStrip>
      </div>
    );
  }

  return (
    <React.Suspense fallback={null}>
      <FertigmeldungFull />
    </React.Suspense>
  );
}
