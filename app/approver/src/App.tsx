import { useEffect, useReducer } from 'react';
import { Avatar, FlexibleColumnLayout, ShellBar } from '@ui5/webcomponents-react';
import FCLLayout from '@ui5/webcomponents-fiori/dist/types/FCLLayout.js';
import { t } from '@tpw/shared/src/i18n/index';
import { ApproveApi } from '@tpw/shared/src/api/approve-client';
import { WizardApi } from '@tpw/shared/src/api/client';
import { appReducer, initialState } from './state';
import type { SessionRow } from '@tpw/shared/src/api/types';
import SessionList from './components/SessionList';
import DetailHeader from './components/DetailHeader';
import AssistantPanel from './components/AssistantPanel';

export default function App() {
  const [state, dispatch] = useReducer(appReducer, undefined, initialState);

  useEffect(() => {
    ApproveApi.listPendingSessions()
      .then((sessions) => dispatch({ type: 'SESSIONS_LOADED', sessions }))
      .catch(() => dispatch({ type: 'SESSIONS_LOADED', sessions: [] }));
  }, []);

  const handleSelectSession = (session: SessionRow) => {
    Promise.all([
      WizardApi.loadDerivedTPs(session.sessionId),
      WizardApi.loadSessionAnswers(session.sessionId),
      ApproveApi.pruefeVollstaendigkeit(session.sessionId),
    ])
      .then(([tps, answers, vollstaendigkeit]) => {
        dispatch({ type: 'SELECT_SESSION', session, tps, answers, vollstaendigkeit });
      })
      .catch(console.error);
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
      onApprove={() => { /* Task 7 */ }}
      onAddTp={() => { /* Task 6 */ }}
      onReject={() => { /* Task 7 */ }}
      onToggleAssistant={() => dispatch({ type: 'TOGGLE_ASSISTANT' })}
    />
  ) : null;

  const endColumn = state.assistantOpen ? (
    <AssistantPanel dispatch={dispatch} />
  ) : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh' }}>
      <ShellBar
        primaryTitle={t('approver.appTitle')}
        secondaryTitle={t('approver.appSubtitle')}
        showNotifications
      >
        <Avatar slot="profile" initials="TH" colorScheme="Accent3" />
      </ShellBar>
      <FlexibleColumnLayout
        layout={layout}
        style={{ flex: 1, overflow: 'hidden' }}
        startColumn={startColumn}
        midColumn={midColumn}
        endColumn={endColumn}
      />
    </div>
  );
}
