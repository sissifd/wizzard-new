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
  const [state] = useReducer(appReducer, undefined, initialState);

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
      <SubheaderBar submittable={state.phase === 'ready'} />
      <div className="main-columns">
        <ChatPanel phase={state.phase} />
        <TpPanel tps={state.tps} />
      </div>
    </div>
  );
}
