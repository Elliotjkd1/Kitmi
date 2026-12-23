import { describe, expect, it } from 'vitest';
import type { Project } from '../state/store';
import { displayName, hasGivenName, shortName } from './names';

const project = (over: Partial<Project>): Project => ({ id: 'p', name: '', created: 0, updated: 0, versions: [], chat: [], ...over });
const said = (text: string) => [{ id: 'm', role: 'user' as const, text, at: 0 }];

describe('short names', () => {
  it('names the subject, not the whole request', () => {
    expect(shortName('dune house of arteries logo with a hawk coloring: off white, mithril green, and black.')).toBe('Dune house of arteries logo');
    expect(shortName('Can you please design me a small red tractor, about 150 pieces')).toBe('Small red tractor');
    expect(shortName('A cozy corner bakery with a striped awning')).toBe('Cozy corner bakery');
    expect(shortName('make me a 600 piece Tudor style home')).toBe('600 piece Tudor style home');
  });
  it('copes with odd input', () => {
    expect(shortName('🦊🦊')).toBe('New build');
    expect(shortName('make a')).toBe('Make');
    expect(shortName('x'.repeat(200)).length).toBeLessThanOrEqual(34);
    expect(shortName('a lighthouse on a very long and winding rocky coast near the sea').length).toBeLessThanOrEqual(34);
  });
  it('shortens an old unfinished name but never one the person typed', () => {
    const text = 'dune house of arteries logo with a hawk coloring: off white, mithril green, and black.';
    const old = project({ name: `D${text.slice(1, 48)}`, chat: said(text) });
    expect(displayName(old)).toBe('Dune house of arteries logo');
    expect(hasGivenName(old)).toBe(true);
    const typed = project({ name: 'My bird', autoName: 'Dune house of arteries logo', chat: said(text) });
    expect(displayName(typed)).toBe('My bird');
    expect(hasGivenName(typed)).toBe(false);
  });
});

it('does not eat the first word of a real name', () => {
  expect(shortName('A-frame cabin')).toBe('A-frame cabin');
  expect(shortName('US Capitol building')).toBe('US Capitol building');
  expect(shortName('make us a red barn')).toBe('Red barn');
});
