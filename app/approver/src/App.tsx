import { useEffect, useReducer, useState } from 'react';
import { Avatar, FlexibleColumnLayout, MessageStrip, ShellBar } from '@ui5/webcomponents-react';
import FCLLayout from '@ui5/webcomponents-fiori/dist/types/FCLLayout.js';
import MessageStripDesign from '@ui5/webcomponents/dist/types/MessageStripDesign.js';
import { t } from '@tpw/shared/src/i18n/index';
import { ApproveApi } from '@tpw/shared/src/api/approve-client';
import { WizardApi } from '@tpw/shared/src/api/client';
import { appReducer, initialState } from './state';
import { rootKey } from '@tpw/shared/src/domain/tp';
import type { SessionRow } from '@tpw/shared/src/api/types';
import SessionList from './components/SessionList';
import DetailHeader from './components/DetailHeader';
import AssistantPanel from './components/AssistantPanel';
import ApproveDialog from './components/ApproveDialog';
import RejectDialog from './components/RejectDialog';
import AddTpDialog from './components/AddTpDialog';

export default function App() {
  const [state, dispatch] = useReducer(appReducer, undefined, initialState);
  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [addTpOpen, setAddTpOpen] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    ApproveApi.listPendingSessions()
      .then((sessions) => dispatch({ type: 'SESSIONS_LOADED', sessions }))
      .catch((err) => {
        const msg = err instanceof Error ? err.message : String(err);
        setErrorMsg(msg);
        dispatch({ type: 'SESSIONS_LOADED', sessions: [] });
      });
  }, []);

  const handleSelectSession = (session: SessionRow) => {
    setErrorMsg(null);
    Promise.all([
      WizardApi.loadDerivedTPs(session.sessionId),
      WizardApi.loadSessionAnswers(session.sessionId),
      ApproveApi.pruefeVollstaendigkeit(session.sessionId),
    ])
      .then(([tps, answers, vollstaendigkeit]) => {
        dispatch({ type: 'SELECT_SESSION', session, tps, answers, vollstaendigkeit });
      })
      .catch((err) => {
        const msg = err instanceof Error ? err.message : String(err);
        setErrorMsg(msg);
      });
  };

  const layout = !state.selected
    ? FCLLayout.OneColumn
    : state.assistantOpen
      ? FCLLayout.ThreeColumnsMidExpanded
      : FCLLayout.TwoColumnsMidExpanded;

  const startColumn = (
    <SessionList
      sessions={state.sessions}
      selected={state.selected}
      onSelectSession={handleSelectSession}
    />
  );

  const midColumn = state.selected ? (
    <DetailHeader
      session={state.selected}
      tps={state.tps}
      prevTpKeys={state.prevTpKeys}
      answers={state.answers}
      vollstaendigkeit={state.vollstaendigkeit}
      dispatch={dispatch}
      onApprove={() => setApproveOpen(true)}
      onAddTp={() => setAddTpOpen(true)}
      onReject={() => setRejectOpen(true)}
      onToggleAssistant={() => dispatch({ type: 'TOGGLE_ASSISTANT' })}
    />
  ) : null;

  const endColumn = state.assistantOpen ? (
    <AssistantPanel
      selected={state.selected}
      sessionId={state.selected?.sessionId ?? ''}
      answers={state.answers}
      vollstaendigkeit={state.vollstaendigkeit}
      assistantMessages={state.assistantMessages}
      explainPending={state.explainPending}
      lastGreetedSessionId={state.lastGreetedSessionId}
      dispatch={dispatch}
    />
  ) : null;

  const unbestaetigt = state.answers.filter((a) => a.source === 'agent-default').length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      <ShellBar
        primaryTitle={t('approver.appTitle')}
        secondaryTitle={t('approver.appSubtitle')}
        showNotifications
      >
        <Avatar slot="profile" initials="TH" colorScheme="Accent3" />
      </ShellBar>
      {errorMsg && (
        <MessageStrip
          design={MessageStripDesign.Negative}
          hideCloseButton={false}
          onClose={() => setErrorMsg(null)}
        >
          {errorMsg}
        </MessageStrip>
      )}
      <FlexibleColumnLayout
        layout={layout}
        style={{ flex: 1, overflow: 'hidden' }}
        startColumn={startColumn}
        midColumn={midColumn}
        endColumn={endColumn}
      />

      {state.selected && (
        <>
          <ApproveDialog
            open={approveOpen}
            sessionId={state.selected.sessionId}
            rootKey={rootKey(state.selected.ds100, state.selected.switchNumber)}
            tpCount={state.tps.length}
            vollstaendigkeit={state.vollstaendigkeit}
            unbestaetigt={unbestaetigt}
            dispatch={dispatch}
            onClose={() => setApproveOpen(false)}
          />
          <RejectDialog
            open={rejectOpen}
            sessionId={state.selected.sessionId}
            vollstaendigkeit={state.vollstaendigkeit}
            unbestaetigt={unbestaetigt}
            dispatch={dispatch}
            onClose={() => setRejectOpen(false)}
          />
          <AddTpDialog
            open={addTpOpen}
            sessionId={state.selected.sessionId}
            onClose={() => setAddTpOpen(false)}
          />
        </>
      )}
    </div>
  );
}
