import { useEffect, useState } from 'react';

export type Page = 'home' | 'studio' | 'hello' | 'bricks' | 'shelf' | 'prices' | 'ui';
const PAGES: Record<string, Page> = { '': 'home', studio: 'studio', hello: 'hello', inventory: 'bricks', bricks: 'bricks', projects: 'shelf', shelf: 'shelf', about: 'prices', prices: 'prices', ui: 'ui' };
const get = (): Page => PAGES[window.location.hash.replace(/^#\/?/, '').split('?')[0]] ?? 'home';

export function useRoute(): Page {
  const [page, setPage] = useState(get);
  useEffect(() => {
    const on = () => { setPage(get()); window.scrollTo(0, 0); };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return page;
}

export function go(path: string) { window.location.hash = `#/${path}`; }
