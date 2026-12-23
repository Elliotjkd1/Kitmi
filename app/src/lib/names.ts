import type { Project } from '../state/store';

/** The short name a build carries until its design brings a better one: the subject, not the whole request. */
const LEAD = /^(?:(?:please|hey|hi|ok|kitmi|can you|could you|would you|i want|i would like|i'd like|i need|(?:give|show|get|make|build|design|draw|create) us|let's|help me|to|design|make|build|create|draw|generate|give|show|get|me|something like|a|an|the|my|some)(?:[\s,]+|$))+/i;
const STOP = /[,:;.!?\n(]|\s(?:with|using|in the colou?rs?|colou?red|colou?ring|that|which|where|for under|under \$|in no more|in \d+|made (?:of|from)|and (?:make|give|use))\b/i;

export function shortName(prompt: string): string {
  const all = prompt.replace(/\s+/g, ' ').trim();
  const rest = all.replace(LEAD, '');
  const subject = (rest.split(STOP)[0].trim() || rest || all).replace(/\s+(?:of|in|on|and|or|for|to|a|an|the)$/i, '');
  let name = '';
  for (const w of subject.split(' ').slice(0, 6)) { if (name && name.length + w.length + 1 > 34) break; name = name ? `${name} ${w}` : w; }
  name = [...name].slice(0, 34).join('').replace(/\s+(?:of|in|on|and|or|for|to|a|an|the)$/i, '').trim();
  return /[\p{L}\p{N}]/u.test(name) ? name[0].toUpperCase() + name.slice(1) : 'New build';
}

/** What builds were called before short names: the first 48 characters of the request. */
const cutName = (text: string) => { const n = text.slice(0, 48); return n ? n[0].toUpperCase() + n.slice(1) : ''; };

/** True while the build still has the name Kitmi gave it, so its design may rename it. */
export function hasGivenName(p: Project): boolean {
  return p.name === p.autoName || (!p.autoName && p.name === cutName(p.chat.find((m) => m.role === 'user')?.text ?? ''));
}

/** The name to show. Unfinished builds saved with the start of their request as a name get a short one. */
export const displayName = (p: Project): string => (!p.versions.length && !p.autoName && p.name && hasGivenName(p) ? shortName(p.chat.find((m) => m.role === 'user')!.text) : p.name);
