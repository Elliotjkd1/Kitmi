import wordmark from '../assets/wordmark.svg';
import type { Page } from '../lib/route';
import { Mark } from '../ui';

/** `build` is where Build leads: the open build, or Home. */
export default function Header({ page, build }: { page: Page; build: 'home' | 'studio' }) {
  const link = (href: string, label: string, pages: Page[]) => <a href={href} aria-current={pages.includes(page) ? 'page' : undefined}>{label}</a>;
  return (
    <header className="k-top">
      <a className="k-logo" href="#/" aria-label="Kitmi, home"><Mark /><img src={wordmark} width={76} height={25} alt="" /></a>
      <nav className="k-nav" aria-label="Main">
        {link(build === 'studio' && page !== 'home' ? '#/studio' : '#/', 'Build', ['home', 'studio'])}
        {link('#/inventory', 'My bricks', ['bricks', 'hello'])}
        {link('#/projects', 'Shelf', ['shelf'])}
      </nav>
    </header>
  );
}
