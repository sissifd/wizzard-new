import { lazy, Suspense, useReducer } from 'react';
import Shell from './components/Shell';
import SubheaderBar from './components/SubheaderBar';
import ChatPanel from './components/ChatPanel';
import TpPanel from './components/TpPanel';
import { initialState, appReducer } from './state';
import './App.css';

const GalleryLazy =
  import.meta.env.VITE_GALLERY === '1'
    ? lazy(() => import('./dev/Gallery').then((m) => ({ default: m.Gallery })))
    : null;

export default function App() {
  const [state, dispatch] = useReducer(appReducer, undefined, initialState);

  if (GalleryLazy && window.location.pathname === '/_gallery') {
    return (
      <Suspense fallback={null}>
        <GalleryLazy />
      </Suspense>
    );
  }

  return (
    <div className="app-layout">
      <Shell />
      <SubheaderBar
        phase={state.phase}
        session={state.session}
        submittable={state.phase === 'ready' && state.tps.length > 0 && state.openFields.length === 0}
      />
      <div className="main-columns">
        <ChatPanel state={state} dispatch={dispatch} />
        <TpPanel tps={state.tps} session={state.session} openFields={state.openFields} prevTpKeys={state.prevTpKeys} />
      </div>
    </div>
  );
}
