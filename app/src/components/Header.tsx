import wordmark from '../assets/wordmark.svg';
import type { Page } from '../lib/route';
import { useStore } from '../state/store';
import { Mark } from '../ui';

export default function Header({ page }: { page: Page }) {
  const { state } = useStore();
  const link = (href: string, label: string, pages: Page[]) => <a href={href} aria-current={pages.includes(page) ? 'page' : undefined}>{label}</a>;
  return (
    <header className="k-top">
      <a className="k-logo" href="#/" aria-label="Kitmi, home"><Mark /><img src={wordmark} width={76} height={25} alt="" /></a>
      <nav className="k-nav" aria-label="Main">
        {/* Build goes back to the open build, if there is one */}
        {link(state.currentId && page !== 'home' ? '#/studio' : '#/', 'Build', ['home', 'studio'])}
        {link('#/inventory', 'My bricks', ['bricks', 'hello'])}
        {link('#/projects', 'Shelf', ['shelf'])}
      </nav>
    </header>
  );
}
