import { lazy, Suspense } from 'react';
import Shell from './components/Shell';

const GalleryLazy = import.meta.env.VITE_GALLERY === '1'
  ? lazy(() => import('./dev/Gallery').then((m) => ({ default: m.Gallery })))
  : null;

export default function App() {
  if (GalleryLazy && window.location.pathname === '/_gallery') {
    return (
      <Suspense fallback={null}>
        <GalleryLazy />
      </Suspense>
    );
  }
  return <Shell />;
}
