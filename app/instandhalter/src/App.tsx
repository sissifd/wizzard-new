import Shell from './components/Shell';
import { Gallery } from './dev/Gallery';

export default function App() {
  if (window.location.pathname === '/_gallery') {
    return <Gallery />;
  }
  return <Shell />;
}
