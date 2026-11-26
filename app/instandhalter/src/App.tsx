import { lazy, Suspense, useReducer, useState, useCallback } from 'react';
import { Toast } from '@ui5/webcomponents-react';
import Shell from './components/Shell';
import SubheaderBar from './components/SubheaderBar';
import ChatPanel from './components/ChatPanel';
import TpPanel from './components/TpPanel';
import { SubmitDialog } from './components/SubmitDialog';
import MySwitchesPanel from './components/MySwitchesPanel';
import { initialState, appReducer } from './state';
import type { AppAction } from './state';
import { WizardApi } from '@tpw/shared/src/api/client';
import { BackendError } from '@tpw/shared/src/api/errors';
import { t } from '@tpw/shared/src/i18n/index';
import { A2aClient } from './api/a2aClient';
import './App.css';

const GalleryLazy =
  import.meta.env.VITE_GALLERY === '1'
    ? lazy(() => import('./dev/Gallery').then((m) => ({ default: m.Gallery })))
    : null;

export default function App() {
  const [state, dispatch] = useReducer(appReducer, undefined, initialState);
  // Wrap dispatch to reset A2A context on RESET
  const wrappedDispatch = useCallback((action: AppAction) => {
    if (action.type === 'RESET') A2aClient.reset();
    dispatch(action);
  }, []);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [toastOpen, setToastOpen] = useState(false);
  const [toastText, setToastText] = useState('');
  const [panelOpen, setPanelOpen] = useState(false);

  if (GalleryLazy && window.location.pathname === '/_gallery') {
    return (
      <Suspense fallback={null}>
        <GalleryLazy />
      </Suspense>
    );
  }

  const submittable =
    state.phase === 'ready' && state.tps.length > 0 && state.openFields.length === 0;

  const handleSubmitClick = () => {
    setDialogOpen(true);
  };

  const handleConfirmSubmit = async () => {
    if (!state.session) return;
    setSubmitting(true);
    try {
      await WizardApi.submitSession(state.session.sessionId);
      dispatch({ type: 'SUBMITTED' });
      setDialogOpen(false);
      setToastText(t('instandhalter.toastSubmitted', { count: state.tps.length }));
      setToastOpen(true);
    } catch (err) {
      setDialogOpen(false);
      const message = err instanceof BackendError ? err.message : String(err);
      dispatch({ type: 'ADD_MSG', payload: { kind: 'error', text: message } });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="app-layout">
      <Shell />
      <SubheaderBar
        phase={state.phase}
        session={state.session}
        submittable={submittable}
        onSubmitClick={handleSubmitClick}
        onMySwitchesClick={() => setPanelOpen((o) => !o)}
      />
      <div className="main-columns">
        <ChatPanel state={state} dispatch={wrappedDispatch} />
        <TpPanel
          tps={state.tps}
          session={state.session}
          openFields={state.openFields}
          prevTpKeys={state.prevTpKeys}
        />
      </div>
      {state.session !== null && (
        <SubmitDialog
          open={dialogOpen}
          session={state.session}
          tps={state.tps}
          defaultsCount={state.defaultsCount}
          submitting={submitting}
          onConfirm={() => void handleConfirmSubmit()}
          onCancel={() => setDialogOpen(false)}
        />
      )}
      {panelOpen && <MySwitchesPanel onClose={() => setPanelOpen(false)} />}
      <Toast
        open={toastOpen}
        placement="BottomCenter"
        onClose={() => setToastOpen(false)}
      >
        {toastText}
      </Toast>
    </div>
  );
}
