import { useState } from 'react';
import { Card } from '@tpw/shared/src/ui/Card';
import { KpiTile } from '@tpw/shared/src/ui/KpiTile';
import { ChatBubble } from '@tpw/shared/src/ui/ChatBubble';
import { StatusTag, type UIStatus } from '@tpw/shared/src/ui/StatusTag';
import { AOTag } from '@tpw/shared/src/ui/AOTag';
import { ProgressDialog } from '@tpw/shared/src/ui/ProgressDialog';

const ALL_STATUSES: UIStatus[] = [
  'draft', 'open', 'ready', 'rejected', 'submitted',
  'editing', 'approved', 'created', 'failed', 'inReview', 'needsFix',
];

const container: React.CSSProperties = {
  padding: '24px',
  display: 'flex',
  flexDirection: 'column',
  gap: '24px',
  maxWidth: '800px',
};

const row: React.CSSProperties = {
  display: 'flex',
  flexWrap: 'wrap',
  gap: '8px',
  alignItems: 'center',
};

const grid4: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
  gap: '12px',
};

const chatColumn: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
};

export function Gallery() {
  const [dialogOpen, setDialogOpen] = useState(false);

  return (
    <div style={container}>
      <h2 style={{ margin: 0, fontSize: '16px' }}>Component Gallery</h2>

      {/* Card */}
      <Card title="Karte mit Titel" subtitle="Untertitel">
        <p style={{ margin: 0, fontSize: '14px' }}>Karteninhalt</p>
      </Card>

      {/* KpiTile */}
      <div style={grid4}>
        <KpiTile label="TPs gesamt" value="12" tone="neutral" />
        <KpiTile label="Pflicht (A)" value="8" tone="neutral" />
        <KpiTile label="Optional (O)" value="4" tone="positive" />
        <KpiTile label="Offene Pflicht" value="3" tone="critical" />
      </div>

      {/* ChatBubble */}
      <div style={chatColumn}>
        <ChatBubble kind="bot">Bot-Nachricht</ChatBubble>
        <ChatBubble kind="user">Nutzer-Nachricht</ChatBubble>
        <ChatBubble kind="ack">+3 TPs: ZUBA-VE-01, …</ChatBubble>
        <span data-testid="bubble-error">
          <ChatBubble kind="error">Fehler: Verbindung unterbrochen</ChatBubble>
        </span>
        <ChatBubble kind="done">Alle Angaben sind erfasst.</ChatBubble>
      </div>

      {/* StatusTag — data-testid forwarded to the ui5-tag element */}
      <div style={row}>
        {ALL_STATUSES.map((s) => (
          <StatusTag key={s} status={s} data-testid={`status-${s}`} />
        ))}
      </div>

      {/* AOTag — data-testid forwarded to the ui5-tag element */}
      <div style={row}>
        <AOTag automatic={true} data-testid="ao-a" />
        <AOTag automatic={false} data-testid="ao-o" />
        <AOTag automatic={true} isNew data-testid="ao-new-a" />
        <AOTag automatic={false} isNew data-testid="ao-new-o" />
      </div>

      {/* ProgressDialog trigger */}
      <button onClick={() => setDialogOpen(true)}>ProgressDialog öffnen</button>
      <ProgressDialog
        open={dialogOpen}
        title="Freigabe"
        steps={[
          { text: 'TP-Struktur validieren', tech: 'validiere(tps)', state: 'done' },
          { text: 'TPs per Bulk anlegen', tech: 'bulkCreateFunctionalLocations', state: 'running' },
          { text: 'Status setzen', tech: 'status = created', state: 'pending' },
        ]}
        onClose={() => setDialogOpen(false)}
      />
    </div>
  );
}
