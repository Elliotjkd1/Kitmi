import { useState } from 'react';
import { go, useRoute } from './lib/route';
import { StoreProvider } from './state/store';
import Header from './components/Header';
import Room from './room/Room';
import BricksPage from './pages/BricksPage';
import HelloPage from './pages/HelloPage';
import PricesPage from './pages/PricesPage';
import ShelfPage from './pages/ShelfPage';
import UiPage from './pages/UiPage';

export { go };

export default function App() {
  const page = useRoute();
  if (page === 'ui') return <div className="k"><UiPage /></div>;
  return <StoreProvider><div className="k"><Pages page={page} /></div></StoreProvider>;
}

function Pages({ page }: { page: ReturnType<typeof useRoute> }) {
  const inRoom = page === 'home' || page === 'studio';
  const [room, setRoom] = useState(inRoom); // built on the first visit, then kept
  if (inRoom && !room) setRoom(true);
  return (
    <>
      {room && <Room page={page} />}
      {!inRoom && <Header page={page} />}
      {page === 'bricks' ? <BricksPage /> : page === 'shelf' ? <ShelfPage /> : page === 'prices' ? <PricesPage /> : page === 'hello' ? <HelloPage /> : null}
    </>
  );
}
