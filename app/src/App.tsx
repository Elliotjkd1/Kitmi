import { useEffect, useState } from 'react';
import { StoreProvider } from './state/store';
import Landing from './pages/Landing';
import Studio from './pages/Studio';
import InventoryPage from './pages/InventoryPage';
import ProjectsPage from './pages/ProjectsPage';
import AboutPage from './pages/AboutPage';

export const BRAND = 'Kitwright';

function useHashRoute() {
  const get = () => (window.location.hash.replace(/^#\/?/, '').split('?')[0] || '');
  const [route, setRoute] = useState(get);
  useEffect(() => {
    const on = () => { setRoute(get()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export function go(path: string) { window.location.hash = `#/${path}`; }

export function BrandMark() {
  return (
    <span className="brand-mark" aria-hidden>
      <i style={{ background: 'var(--red)' }} /><i style={{ background: 'var(--yellow)' }} />
      <i style={{ background: 'var(--blue)' }} /><i style={{ background: 'var(--green)' }} />
    </span>
  );
}

function Header({ route }: { route: string }) {
  const link = (path: string, label: string, short: string) => <a href={`#/${path}`} className={route === path ? 'active' : ''} aria-label={label}><span className="nav-long">{label}</span><span className="nav-short">{short}</span></a>;
  return (
    <header className="topbar">
      <a className="brand" href="#/"><BrandMark />{BRAND}</a>
      <nav className="nav" aria-label="Main">
        {link('studio', 'Design studio', 'Studio')}
        {link('inventory', 'My bricks', 'Bricks')}
        {link('projects', 'Projects', 'Projects')}
        {link('about', 'How pricing works', 'Pricing')}
      </nav>
      <span className="proto-pill" title="This is a local prototype. Orders and payments are simulated.">Prototype · orders are simulated</span>
    </header>
  );
}

export default function App() {
  const route = useHashRoute();
  return (
    <StoreProvider>
      <Header route={route} />
      {route === 'studio' ? <Studio /> : route === 'inventory' ? <InventoryPage /> : route === 'projects' ? <ProjectsPage /> : route === 'about' ? <AboutPage /> : <Landing />}
    </StoreProvider>
  );
}
