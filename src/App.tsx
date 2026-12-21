import { lazy, Suspense, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { Header, Footer } from './components/Chrome';
import Home from './pages/Home';

const Registry = lazy(() => import('./pages/Registry'));
const Agent = lazy(() => import('./pages/Agent'));
const Investigate = lazy(() => import('./pages/Investigate'));
const Method = lazy(() => import('./pages/Method'));
const Upcoming = lazy(() => import('./pages/Upcoming'));
const NotFound = lazy(() => import('./pages/NotFound'));

function ScrollTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1));
      if (el) {
        el.scrollIntoView();
        return;
      }
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

function Titles() {
  const { pathname } = useLocation();
  useEffect(() => {
    const seg = pathname.split('/').filter(Boolean);
    const map: Record<string, string> = {
      registry: 'Registry',
      investigate: 'Investigate',
      method: 'Drift Score method',
      upcoming: 'Upcoming',
      agent: seg[1] ? seg[1].toUpperCase() : 'Agent',
    };
    document.title = seg.length ? `${map[seg[0]] ?? 'Not found'} · GOALDRIFT` : 'GOALDRIFT · Is your AI coin doing what it said?';
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollTop />
      <Titles />
      <a href="#main" className="sr-only">
        Skip to content
      </a>
      <Header />
      <main id="main">
        <Suspense fallback={<div className="wrap page-loading label">Loading…</div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/registry" element={<Registry />} />
            <Route path="/agent/:slug" element={<Agent />} />
            <Route path="/investigate" element={<Investigate />} />
            <Route path="/investigate/:ca" element={<Investigate />} />
            <Route path="/method" element={<Method />} />
            <Route path="/upcoming" element={<Upcoming />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
