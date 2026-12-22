import { useRoute, go } from './lib/route';
import { StoreProvider } from './state/store';
import Header from './components/Header';
import Room from './room/Room';
import Studio from './pages/Studio';
import InventoryPage from './pages/InventoryPage';
import ProjectsPage from './pages/ProjectsPage';
import AboutPage from './pages/AboutPage';
import UiPage from './pages/UiPage';

export { go };

export default function App() {
  const page = useRoute();
  if (page === 'ui') return <div className="k"><UiPage /></div>;
  return (
    <StoreProvider>
      <div className="k">
        {page === 'home' ? <Room page={page} /> : <Header page={page} build="studio" />}
        {page === 'studio' ? <Studio /> : page === 'bricks' ? <InventoryPage /> : page === 'shelf' ? <ProjectsPage /> : page === 'prices' ? <AboutPage /> : null}
      </div>
    </StoreProvider>
  );
}
