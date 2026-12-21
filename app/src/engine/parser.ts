import type { ColorId, DesignIntent, Relation, Subject, SubjectType } from './types';
import { COLOR_WORDS, colorName } from './catalog';
import { RECIPES, RECIPE_BY_TYPE, type Recipe } from './templates';

/**
 * LOCAL RULE-BASED INTERPRETER (not an AI model).
 * Converts free text into a structured DesignIntent, or applies conversational edits to an existing one.
 * The same DesignIntent JSON schema is what an LLM planner would emit in the future (see docs/architecture).
 */

export interface ParseOutcome {
  intent: DesignIntent | null;
  changes: string[]; // human-readable description of what changed / was understood
  action?: 'showMissing' | 'showInstructions' | 'showParts' | 'autoOwned';
  clarification?: string;
  isNew: boolean;
}

const NUM: Record<string, number> = { a: 1, an: 1, one: 1, single: 1, two: 2, both: 2, pair: 2, three: 3, four: 4, five: 5, six: 6, couple: 2 };
const SIZE: [RegExp, number][] = [[/\b(tiny|micro|itty)\b/, 0.6], [/\b(small|mini|miniature|little|compact)\b/, 0.75], [/\b(medium|normal)\b/, 1],
  [/\b(big|large)\b/, 1.35], [/\b(huge|giant|massive|enormous)\b/, 1.7]];

/** Things people ask for that the engine cannot represent yet (disclosed, never faked). */
const UNSUPPORTED = ['dragon', 'horse', 'unicorn', 'person', 'people', 'man', 'woman', 'minifigure', 'minifig', 'figure', 'elephant', 'bird', 'flower',
  'flowers', 'train', 'helicopter', 'dinosaur', 't-rex', 'shark', 'fish', 'moat', 'flag', 'river', 'statue', 'logo', 'portrait', 'photo', 'face',
  'mountain', 'volcano', 'motorcycle', 'bike', 'bicycle', 'skyscraper', 'eiffel', 'airport', 'garden', 'pool', 'lake', 'waterfall', 'cloud', 'moon', 'planet'];

const SMOOTH_CUE = /\b(tiled|tiles|studless|smooth (tops?|finish|surfaces?|look)|finished (look|tops?)|hide (the )?studs|no studs)\b/;

export const TRADEMARK_HINTS = ['star wars', 'millennium falcon', 'hogwarts', 'harry potter', 'marvel', 'batman', 'spider-man', 'spiderman', 'mario', 'pokemon',
  'pikachu', 'disney', 'mickey', 'minecraft', 'ferrari', 'lamborghini', 'porsche', 'nike', 'coca-cola', 'tardis', 'enterprise'];

const ROLE_WORDS: Record<string, string[]> = {
  roof: ['roof', 'roofs', 'rooftop', 'rooftops', 'spire', 'spires'], wall: ['wall', 'walls', 'stone'], wheels: ['wheel', 'wheels', 'tires', 'tyres'],
  body: ['body', 'paint', 'skin', 'fur'], window: ['window', 'windows', 'glass'], door: ['door', 'doors'], sail: ['sail', 'sails'], hat: ['hat', 'cap'],
  eyes: ['eye', 'eyes'], shell: ['shell'], hull: ['hull'], wings: ['wing', 'wings'], leaves: ['leaves', 'leaf', 'canopy'], trunk: ['trunk'],
  field: ['field', 'grass', 'pitch'], stands: ['stands', 'seats', 'seating'], letters: ['letters', 'text', 'lettering'], base: ['base', 'ground', 'baseplate'],
  heart: ['heart'], chimney: ['chimney'], deck: ['deck'], drawbridge: ['drawbridge'], gate: ['gate'], piers: ['piers', 'pillars'], rail: ['rails', 'railing'],
  limbs: ['arms', 'legs', 'limbs'], cockpit: ['cockpit', 'canopy'], engines: ['engine', 'engines'], accent: ['accent', 'stripe', 'stripes', 'trim'],
  stone: ['stone', 'blocks'], collar: ['collar'], lights: ['lights', 'headlights'], ears: ['ears'], mast: ['mast'], cabin: ['cabin'], nose: ['nose'],
};

const COUNT_PARAMS: Record<string, string[]> = { towers: ['tower', 'towers', 'turret', 'turrets'], floors: ['floor', 'floors', 'story', 'stories', 'storey', 'storeys', 'level', 'levels'], tiers: ['tier', 'tiers'] };

const RELATION_PATTERNS: [RegExp, Relation][] = [
  [/\b(to the left|on the left|left of|left side)\b/, 'left'], [/\b(to the right|on the right|right of|right side)\b/, 'right'],
  [/\b(in front( of)?)\b/, 'front'], [/\b(behind|in back of|at the back)\b/, 'behind'], [/\b(next to|beside|alongside|near)\b/, 'right'],
  [/\b(on (its|his|her|their|the) back|on top( of)?|on|riding|atop|carrying|sitting on|standing on)\b/, 'on'],
];

let idCounter = 0;
const newId = () => `s${++idCounter}${Math.random().toString(36).slice(2, 6)}`;

export function blankIntent(): DesignIntent {
  return { subjects: [], mode: 'market', allowColorSubstitution: true, hollow: true, unsupported: [], notes: [] };
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Find every recipe noun occurrence, longest phrase first, without overlaps. */
function findSubjects(t: string): { type: SubjectType; start: number; end: number; word: string }[] {
  const hits: { type: SubjectType; start: number; end: number; word: string }[] = [];
  const words = RECIPES.flatMap((r) => r.words.map((w) => ({ w, type: r.type }))).sort((a, b) => b.w.length - a.w.length);
  const taken: boolean[] = [];
  for (const { w, type } of words) {
    const re = new RegExp(`\\b${esc(w)}s?\\b`, 'g');
    let m: RegExpExecArray | null;
    while ((m = re.exec(t))) {
      const s = m.index, e = m.index + m[0].length;
      if (taken.slice(s, e).some(Boolean)) continue;
      for (let i = s; i < e; i++) taken[i] = true;
      hits.push({ type, start: s, end: e, word: m[0] });
    }
  }
  return hits.sort((a, b) => a.start - b.start);
}

/** "blue roofs", "roofs in blue", "roof to red", "red hat" -> role colours within a text window. */
function roleColors(win: string, recipe: Recipe): { role: string; color: ColorId; enables?: string }[] {
  const out: { role: string; color: ColorId; enables?: string }[] = [];
  for (const [role, words] of Object.entries(ROLE_WORDS)) {
    if (!(role in recipe.colors)) continue;
    for (const w of words) {
      const re1 = new RegExp(`\\b([a-z]+(?: [a-z]+)?)\\s+${esc(w)}\\b`, 'g'); // COLOR role
      let m: RegExpExecArray | null;
      while ((m = re1.exec(win))) {
        const phrase = m[1];
        const parts = phrase.split(' ');
        const cands = [phrase, parts[parts.length - 1]];
        for (const c of cands) {
          const hit = COLOR_WORDS.find(([cw]) => cw === c);
          if (hit) { out.push({ role, color: hit[1], enables: featureFor(recipe, w) }); break; }
        }
      }
      const re2 = new RegExp(`\\b${esc(w)}\\s+(?:to|in|into|as|are|is|be|should be|colou?red)\\s+([a-z]+(?: [a-z]+)?)`, 'g'); // role to COLOR
      while ((m = re2.exec(win))) {
        const hit = COLOR_WORDS.find(([cw]) => cw === m![1] || cw === m![1].split(' ')[0]);
        if (hit) out.push({ role, color: hit[1] });
      }
    }
  }
  return out;
}

function featureFor(recipe: Recipe, word: string): string | undefined {
  for (const [f, words] of Object.entries(recipe.featureWords ?? {})) if (words.includes(word)) return f;
  return undefined;
}

function mainRole(recipe: Recipe) { return Object.keys(recipe.colors)[0]; }

function parseBudget(t: string): { budget?: number; scope?: 'total' | 'additional' } {
  const m = t.match(/(?:under|below|less than|max(?:imum)?|no more than|within|at most|budget(?: of)?|up to|cheaper than|for)\s*(?:a\s+)?\$\s?(\d+(?:\.\d+)?)/) ??
    t.match(/\$\s?(\d+(?:\.\d+)?)\s*(?:budget|max|or less)/);
  if (!m) return {};
  const after = t.slice((m.index ?? 0), (m.index ?? 0) + m[0].length + 40);
  const scope = /additional|extra|more pieces|in new|of new|to buy|in pieces|in parts/.test(after) ? 'additional' : 'total';
  return { budget: Number(m[1]), scope };
}

function parseMode(t: string): DesignIntent['mode'] | undefined {
  const ownedOnly = /\b(only|just|exclusively)\b[^.]*\b(own|have|already)\b|\bwhat i (own|have)\b|\bwith my (existing )?(bricks|pieces|sets|collection)\b(?![^.]*(buy|additional|extra|plus|and))|\busing (only )?my (existing |own )?(bricks|pieces|sets|collection)\b(?![^.]*(buy|additional|extra|plus|\$))/;
  const hybrid = /\b(my|existing|own)\b[^.]*\b(sets?|bricks|pieces|collection)\b[^.]*\b(additional|extra|plus|buy the rest|missing|top.?up|\$)/;
  if (hybrid.test(t)) return 'hybrid';
  if (ownedOnly.test(t)) return 'owned';
  if (/\b(buy everything|all new|new parts|market parts|purchase all|full kit)\b/.test(t)) return 'market';
  return undefined;
}

function parseText(raw: string): string | undefined {
  const q = raw.match(/["“']([^"”']{1,12})["”']/);
  if (q) return q[1];
  const m = raw.match(/\b(?:initials|name|letters|word|spelling|spells|saying|says)\s+(?:of\s+)?([A-Za-z0-9&+ ]{1,12}?)(?:\s+(?:in|on|with|for|under|and)\b|[.,!]|$)/i);
  return m?.[1]?.trim();
}

function makeSubject(type: SubjectType, win: string, recipe = RECIPE_BY_TYPE[type]): Subject {
  const s: Subject = { id: newId(), type, scale: 1, colors: {}, params: {}, features: {}, label: recipe.label };
  for (const [re, v] of SIZE) if (re.test(win)) s.scale = v;
  // counts: "two towers", "3 floors"
  for (const [param, words] of Object.entries(COUNT_PARAMS)) {
    if (!(param in recipe.params)) continue;
    const re = new RegExp(`\\b(\\d+|${Object.keys(NUM).join('|')})[\\s-]+(?:[a-z]+\\s+)?(${words.join('|')})\\b`);
    const m = win.match(re);
    if (m) s.params[param] = /\d/.test(m[1]) ? Number(m[1]) : NUM[m[1]];
    else if (param === 'towers' && new RegExp(`\\b(${words.join('|')})\\b`).test(win) && type !== 'tower') s.params.towers = Math.max(recipe.params.towers, 2);
    if (param === 'floors') { const m2 = win.match(/\b(\d+|one|two|three|four)[\s-]stor(?:e)?y\b/); if (m2) s.params.floors = /\d/.test(m2[1]) ? Number(m2[1]) : NUM[m2[1]]; }
  }
  // features
  for (const [f, words] of Object.entries(recipe.featureWords ?? {})) {
    const neg = new RegExp(`\\b(no|without|minus|remove|skip)\\s+(?:the\\s+|any\\s+)?(${words.join('|')})\\b`);
    const pos = new RegExp(`\\b(${words.join('|')})\\b`);
    if (neg.test(win)) s.features[f] = false;
    else if (pos.test(win)) s.features[f] = true;
  }
  // colours
  for (const rc of roleColors(win, recipe)) { s.colors[rc.role] = rc.color; if (rc.enables) s.features[rc.enables] = true; }
  // a colour right before the subject noun (allowing adjectives) = main colour
  const nounRe = new RegExp(`\\b(${recipe.words.map(esc).join('|')})s?\\b`);
  const nm = win.match(nounRe);
  if (nm && nm.index !== undefined) {
    const before = win.slice(Math.max(0, nm.index - 32), nm.index).trim().split(/\s+/).slice(-3);
    for (let i = before.length - 1; i >= 0; i--) {
      const two = before.slice(Math.max(0, i - 1), i + 1).join(' ');
      const hit = COLOR_WORDS.find(([cw]) => cw === two) ?? COLOR_WORDS.find(([cw]) => cw === before[i]);
      if (hit) { if (!(mainRole(recipe) in s.colors)) s.colors[mainRole(recipe)] = hit[1]; break; }
    }
  }
  if (type === 'sign' || type === 'heart') { const tx = parseText(win); if (tx) { s.text = tx; if (type === 'heart') s.text = undefined; } }
  return s;
}

/** Parse a fresh request into a new DesignIntent. */
export function parseNew(raw: string): ParseOutcome {
  const t = ` ${raw.toLowerCase().replace(/[’]/g, "'")} `;
  const intent = blankIntent();
  const changes: string[] = [];
  // "castle with two towers": tower words after a castle are castle parameters, not separate subjects
  const allHits = findSubjects(t);
  const castleAt = allHits.find((h) => h.type === 'castle');
  const hits = allHits.filter((h) => !(castleAt && h.type === 'tower' && h.start > castleAt.start &&
    !/\b(left|right|next to|beside|behind|front)\b/.test(t.slice(h.end, h.end + 30))));
  const { budget, scope } = parseBudget(t);
  const mode = parseMode(t);
  if (mode) intent.mode = mode;
  if (budget) { intent.budget = budget; intent.budgetScope = scope; }
  for (const w of UNSUPPORTED) if (new RegExp(`\\b${esc(w)}s?\\b`).test(t)) intent.unsupported.push(w);
  const tm = TRADEMARK_HINTS.filter((w) => t.includes(w));
  if (tm.length) intent.notes.push(`Request references trademarked/licensed names (${tm.join(', ')}). We generate generic, original designs only and do not reproduce logos or characters.`);

  // text-only requests: initials / names / quotes become a sign
  if (!hits.length && parseText(raw) && /\b(initials|name|letters|word|sign|spell|"|“)/.test(t)) {
    hits.push({ type: 'sign', start: 0, end: 0, word: 'sign' });
  }
  if (!hits.length) {
    if (mode === 'owned') {
      return { intent, changes: ['No specific subject — I will search for the best design your inventory can fully build.'], action: 'autoOwned', isNew: true };
    }
    const tips = /first date|anniversary|memory|place|location/.test(t)
      ? 'Describe what the place looked like — e.g. "a small café with a red roof and a tree beside it", "a bridge with red railings" — or try a heart or a name sign with your initials.'
      : 'Try naming a subject such as a castle, house, tower, car, spaceship, boat, bridge, stadium, robot, turtle, dog, tree, pyramid, heart or a name sign.';
    return { intent: null, changes: [], clarification: `I couldn't find something I know how to build in that request.${intent.unsupported.length ? ` (I can't build ${intent.unsupported.join(', ')} yet.)` : ''} ${tips}`, isNew: true };
  }

  // each subject's noun phrase starts after the last connector ("with", "and", "next to"...) before its noun,
  // so "a green turtle with a tiny red house" gives "tiny red" to the house, not the turtle
  const CONNECTOR = /\b(with|and|plus|beside|next to|near|behind|in front of|on|carrying|wearing|riding)\b|,/g;
  const bounds = hits.map((h, i) => {
    if (i === 0) return 0;
    const seg = t.slice(hits[i - 1].end, h.start);
    let last = -1, m: RegExpExecArray | null;
    CONNECTOR.lastIndex = 0;
    while ((m = CONNECTOR.exec(seg))) last = m.index + m[0].length;
    return hits[i - 1].end + Math.max(0, last);
  });
  hits.forEach((h, i) => {
    const nextStart = i + 1 < hits.length ? bounds[i + 1] : t.length;
    const win = t.slice(bounds[i], nextStart);
    const s = makeSubject(h.type, win);
    if (h.type === 'sign' && !s.text) s.text = parseText(raw) ?? 'HI';
    if (h.type === 'car' && /sports|race/.test(h.word + win)) { s.label = 'Sports car'; if (!('spoiler' in s.features) && /sports|race/.test(win)) s.features.spoiler = true; }
    if (i > 0) {
      const between = t.slice(hits[i - 1].end, h.start) + ' ' + t.slice(h.end, nextStart);
      let rel: Relation = 'right';
      for (const [re, r] of RELATION_PATTERNS) if (re.test(between)) { rel = r; break; }
      s.attachTo = intent.subjects[0].id;
      s.relation = rel;
      if (rel === 'on' && s.scale === 1) s.scale = 0.75;
    }
    intent.subjects.push(s);
  });

  // dedupe "castle with two towers": tower words inside a castle request are params, not new subjects
  intent.subjects = intent.subjects.filter((s, i) => !(i > 0 && s.type === 'tower' && intent.subjects[0].type === 'castle' && s.relation !== 'left' && s.relation !== 'right'));

  const prim = intent.subjects[0];
  changes.push(`Understood: ${describeSubject(prim)}${intent.subjects.length > 1 ? `, plus ${intent.subjects.slice(1).map((s) => `${describeSubject(s)} (${s.relation === 'on' ? 'on top' : s.relation})`).join(', ')}` : ''}.`);
  if (SMOOTH_CUE.test(t)) { intent.smoothTops = true; changes.push('Smooth tiled tops: exposed studs capped with flat tiles.'); }
  if (intent.budget) changes.push(`Budget: $${intent.budget}${intent.budgetScope === 'additional' ? ' of additional pieces' : ' total'}.`);
  if (intent.mode !== 'market') changes.push(intent.mode === 'owned' ? 'Mode: build only with bricks you own.' : 'Mode: use your bricks first, buy the rest.');
  if (intent.unsupported.length) changes.push(`Not supported yet: ${intent.unsupported.join(', ')} — left out of the model rather than faked.`);
  return { intent, changes, isNew: true };
}

export function describeSubject(s: Subject) {
  const r = RECIPE_BY_TYPE[s.type];
  const size = s.scale <= 0.6 ? 'tiny ' : s.scale < 0.9 ? 'small ' : s.scale > 1.5 ? 'huge ' : s.scale > 1.1 ? 'large ' : '';
  const main = s.colors[mainRole(r)];
  const extras = Object.entries(s.colors).filter(([k]) => k !== mainRole(r)).map(([k, c]) => `${colorName(c).toLowerCase()} ${k}`);
  const params = Object.entries(s.params).map(([k, v]) => `${v} ${k}`);
  const feats = Object.entries(s.features).map(([k, v]) => (v ? k : `no ${k}`));
  const tail = [...params, ...extras, ...feats];
  return `${size}${main !== undefined ? colorName(main).toLowerCase() + ' ' : ''}${s.label.toLowerCase()}${s.text ? ` "${s.text}"` : ''}${tail.length ? ` (${tail.join(', ')})` : ''}`;
}

const MOD_CUE = /\b(make|change|turn|paint|recolou?r|add|remove|delete|drop|without|no more|keep|use|replace|swap|show|taller|shorter|higher|lower|wider|narrower|bigger|larger|smaller|longer|cheaper|simpler|more|less|fewer|hollow|solid|instead|switch|put|give|set|increase|decrease|reduce|undo)\b/;
const NEW_CUE = /\b(build|create|design|generate|make me|i want|give me|new)\b/;

/** Decide whether text edits the current design or starts a new one. */
export function interpret(raw: string, current: DesignIntent | null, ctx: { lastPrice?: number } = {}): ParseOutcome {
  const t = ` ${raw.toLowerCase().replace(/[’]/g, "'")} `;
  if (!current || !current.subjects.length) return parseNew(raw);
  const hasNewSubject = findSubjects(t).length > 0;
  const looksNew = NEW_CUE.test(t) && hasNewSubject && !/\b(add|put|another|also|too)\b/.test(t);
  if (looksNew) return parseNew(raw);
  if (!MOD_CUE.test(t) && hasNewSubject && !/\b(add|put)\b/.test(t)) return parseNew(raw);
  return applyEdit(raw, current, ctx);
}

function clone<T>(x: T): T { return JSON.parse(JSON.stringify(x)); }

/** Apply conversational modifications. Unmentioned properties are preserved. */
export function applyEdit(raw: string, current: DesignIntent, ctx: { lastPrice?: number } = {}): ParseOutcome {
  const t = ` ${raw.toLowerCase().replace(/[’]/g, "'")} `;
  const intent = clone(current);
  intent.notes = [];
  const changes: string[] = [];
  let action: ParseOutcome['action'];
  const prim = intent.subjects[0];
  const R = (s: Subject) => RECIPE_BY_TYPE[s.type];

  // target subject: one whose type word is mentioned (excluding words used in an "add" clause), else primary
  const mentioned = findSubjects(t);
  const addClause = t.match(/\b(add|put|place|include)\b(.*)$/)?.[2] ?? '';
  const targetOf = () => {
    for (const h of mentioned) {
      if (addClause.includes(h.word)) continue;
      const s = intent.subjects.find((x) => x.type === h.type);
      if (s) return s;
    }
    return prim;
  };
  const target = targetOf();
  const towerTalk = /\btowers?\b/.test(t) && 'towerHeight' in R(target).params;

  // ---- actions
  if (/\b(show|list|which|what)\b[^.]*\b(missing|need to buy|don't have|do not have)\b/.test(t)) { action = 'showMissing'; changes.push('Showing the pieces you are missing.'); }
  else if (/\b(show|open|see)\b[^.]*\binstructions?\b/.test(t)) { action = 'showInstructions'; changes.push('Opening the building instructions.'); }
  else if (/\b(show|open|see)\b[^.]*\b(parts|pieces|bill of materials|bom)\b/.test(t)) { action = 'showParts'; changes.push('Opening the parts list.'); }

  // ---- mode
  const mode = parseMode(t);
  if (mode && mode !== intent.mode) { intent.mode = mode; changes.push(mode === 'owned' ? 'Now building only with bricks you own.' : mode === 'hybrid' ? 'Now using your bricks first and buying the rest.' : 'Now pricing every piece as a new purchase.'); }
  if (/\b(no|remove|without|drop)\b[^.]*\b(tiles?|smooth tops?|smooth finish)\b|\b(show|keep|with) (the )?studs\b/.test(t)) { if (intent.smoothTops) { intent.smoothTops = false; changes.push('Smooth tiled tops removed (studs showing).'); } }
  else if (SMOOTH_CUE.test(t)) { if (!intent.smoothTops) { intent.smoothTops = true; changes.push('Added smooth tiled tops: exposed studs are capped with flat tiles (adds pieces).'); } }
  if (/\b(don't|do not|no)\b[^.]*\b(substitut|change (the )?colou?rs?|swap colou?rs?)/.test(t)) { intent.allowColorSubstitution = false; changes.push('Colour substitutions disabled.'); }
  else if (/\b(allow|ok|okay|fine)\b[^.]*\b(substitut|other colou?rs?|different colou?rs?)/.test(t)) { intent.allowColorSubstitution = true; changes.push('Colour substitutions allowed (always listed).'); }

  // ---- budget
  const { budget, scope } = parseBudget(t);
  if (budget) { intent.budget = budget; intent.budgetScope = scope; changes.push(`Budget set to $${budget}${scope === 'additional' ? ' of additional pieces' : ''}.`); }
  if (/\bcheaper\b|\bless expensive\b|\bcost less\b|\bsave money\b/.test(t) && !budget) {
    if (ctx.lastPrice) { intent.budget = Math.max(5, Math.floor(ctx.lastPrice * 0.8)); intent.budgetScope = intent.mode === 'market' ? 'total' : intent.budgetScope ?? 'total'; changes.push(`Targeting about 20% cheaper: budget $${intent.budget}.`); }
    else intent.notes.push('economy');
  }
  if (/\b(replace|swap|avoid|remove)\b[^.]*\bexpensive\b/.test(t)) { intent.notes.push('economy'); changes.push('Replacing premium-colour parts with standard colours where possible.'); }
  if (/\b(remove|no|drop|clear|without)\b[^.]*\bbudget\b/.test(t)) { intent.budget = undefined; changes.push('Budget limit removed.'); }

  // ---- add subjects / features
  if (addClause) {
    const addHits = findSubjects(` ${addClause} `);
    for (const h of addHits) {
      const s0 = intent.subjects.find((x) => x.type === 'castle');
      const positional = /\b(left|right|front|behind|back|next to|beside|on top|on)\b/.test(addClause);
      if (h.type === 'tower' && s0 && !positional) {
        s0.params.towers = Math.min(4, (s0.params.towers ?? R(s0).params.towers) + 1);
        changes.push(`Castle now has ${s0.params.towers} towers.`);
        continue;
      }
      const s = makeSubject(h.type, addClause);
      if (/\b(smaller|little|small)\b/.test(addClause) && s.scale === 1) s.scale = 0.7;
      if (/\b(bigger|larger)\b/.test(addClause) && s.scale === 1) s.scale = 1.25;
      let rel: Relation = 'right';
      for (const [re, r] of RELATION_PATTERNS) if (re.test(addClause)) { rel = r; break; }
      s.attachTo = prim.id; s.relation = rel;
      if (rel === 'on' && s.scale === 1) s.scale = 0.75;
      intent.subjects.push(s);
      changes.push(`Added ${describeSubject(s)} ${rel === 'on' ? 'on top' : `on the ${rel === 'front' ? 'front' : rel === 'behind' ? 'back' : rel}`}.`);
    }
    for (const s of intent.subjects) for (const [f, words] of Object.entries(R(s).featureWords ?? {})) {
      if (new RegExp(`\\b(${words.join('|')})\\b`).test(addClause) && s.features[f] !== true && !addHits.some((h) => words.includes(h.word))) {
        if (s !== target && s !== prim) continue;
        s.features[f] = true; changes.push(`Added ${f} to the ${s.label.toLowerCase()}.`);
      }
    }
  }

  // ---- remove features / subjects
  const rem = t.match(/\b(remove|delete|drop|take off|take away|get rid of|without|no)\b(.*)$/);
  if (rem && !/\bbudget\b/.test(rem[2]) && !/\bno more than\b/.test(t)) {
    const clause = rem[2];
    let did = false;
    for (const s of intent.subjects) for (const [f, words] of Object.entries(R(s).featureWords ?? {})) {
      if (new RegExp(`\\b(${words.join('|')})\\b`).test(clause) && s.features[f] !== false) {
        s.features[f] = false; changes.push(`Removed ${f} from the ${s.label.toLowerCase()}.`); did = true;
      }
    }
    if (!did) for (const h of findSubjects(` ${clause} `)) {
      if (h.type === 'tower' && 'towers' in R(prim).params) { prim.params.towers = Math.max(0, (prim.params.towers ?? R(prim).params.towers) - 1); changes.push(`Castle now has ${prim.params.towers} towers.`); continue; }
      const idx = intent.subjects.findIndex((s, i) => i > 0 && s.type === h.type);
      if (idx > 0) { changes.push(`Removed the ${intent.subjects[idx].label.toLowerCase()}.`); intent.subjects.splice(idx, 1); }
    }
  }

  // ---- keep N towers
  const keep = t.match(/\bkeep\s+(both|all|the)?\s*(\d+|two|three|four)?\s*towers\b/);
  if (keep && 'towers' in R(prim).params) {
    const n = keep[2] ? (/\d/.test(keep[2]) ? Number(keep[2]) : NUM[keep[2]]) : keep[1] === 'both' ? 2 : prim.params.towers ?? R(prim).params.towers;
    if (n !== undefined) { prim.params.towers = Math.max(n, prim.params.towers ?? R(prim).params.towers); changes.push(`Keeping ${prim.params.towers} towers.`); }
  }
  // explicit counts "3 towers", "two floors"
  for (const [param, words] of Object.entries(COUNT_PARAMS)) {
    const m = t.match(new RegExp(`\\b(\\d+|two|three|four|five|six)\\s+(${words.join('|')})\\b`));
    if (m && !/\bkeep\b/.test(t) && param in R(target).params) { target.params[param] = /\d/.test(m[1]) ? Number(m[1]) : NUM[m[1]]; changes.push(`Set ${param} to ${target.params[param]}.`); }
  }
  if (/\b(add|another|one more|extra)\b[^.]*\b(floor|story|storey|level)\b/.test(t) && 'floors' in R(target).params) {
    target.params.floors = (target.params.floors ?? R(target).params.floors) + 1; changes.push(`Now ${target.params.floors} floors.`);
  }

  // ---- size
  const bump = (s: Subject, key: string, delta: number, label: string) => {
    const r = R(s);
    if (!(key in r.params)) return false;
    const [lo, hi] = r.paramRanges[key] ?? [1, 99];
    const before = s.params[key] ?? r.params[key];
    s.params[key] = Math.max(lo, Math.min(hi, before + delta));
    changes.push(`${label}: ${before} → ${s.params[key]}.`);
    return true;
  };
  if (/\b(taller|higher)\b/.test(t)) {
    if (towerTalk) bump(target, 'towerHeight', 3, 'Tower height');
    else if (!bump(target, 'height', 3, 'Height') && !bump(target, 'floors', 1, 'Floors') && !bump(target, 'tiers', 1, 'Tiers') && !bump(target, 'towerHeight', 3, 'Tower height')) { target.scale = Math.min(2, target.scale * 1.2); changes.push('Scaled up 20% to make it taller.'); }
  }
  if (/\b(shorter|lower)\b/.test(t) && !/\blower (the )?(price|cost)\b/.test(t)) {
    if (towerTalk) bump(target, 'towerHeight', -3, 'Tower height');
    else if (!bump(target, 'height', -3, 'Height') && !bump(target, 'floors', -1, 'Floors') && !bump(target, 'towerHeight', -2, 'Tower height')) { target.scale = Math.max(0.5, target.scale * 0.85); changes.push('Scaled down to make it shorter.'); }
  }
  if (/\b(wider|broader|fatter)\b/.test(t)) { if (!bump(target, 'width', 4, 'Width') && !bump(target, 'wingspan', 2, 'Wingspan')) { target.scale = Math.min(2, target.scale * 1.2); changes.push('Scaled up 20% to make it wider.'); } }
  if (/\b(narrower|thinner|slimmer)\b/.test(t)) { if (!bump(target, 'width', -4, 'Width')) { target.scale = Math.max(0.5, target.scale * 0.85); changes.push('Scaled down to make it narrower.'); } }
  if (/\blonger\b/.test(t)) { if (!bump(target, 'length', 4, 'Length')) { target.scale = Math.min(2, target.scale * 1.2); changes.push('Scaled up to make it longer.'); } }
  if (/\b(bigger|larger)\b/.test(t) && !addClause) { target.scale = Math.min(2, +(target.scale * 1.25).toFixed(2)); changes.push(`Scale → ${target.scale}×.`); }
  if (/\b(smaller|tinier|more compact)\b/.test(t) && !addClause) { target.scale = Math.max(0.5, +(target.scale * 0.8).toFixed(2)); changes.push(`Scale → ${target.scale}×.`); }
  if (/\b(simpler|less detail|fewer details|plainer)\b/.test(t)) { for (const f of DECORATIVE) if (f in R(target).features) target.features[f] = false; changes.push('Removed decorative details.'); }
  if (/\b(more detail|more detailed|fancier|more complex)\b/.test(t)) { for (const f of DECORATIVE) if (f in R(target).features) target.features[f] = true; changes.push('Added all available details.'); }

  // ---- text
  const tx = t.match(/\b(?:text|name|initials|letters|say|says|spell)\b\s*(?:to|=|:)?\s*["“']?([a-z0-9&+ ]{1,12})["”']?/);
  const signS = intent.subjects.find((s) => s.type === 'sign');
  if (tx && signS && /\b(change|make|set|say|spell)\b/.test(t)) { signS.text = tx[1].trim().toUpperCase(); changes.push(`Text set to "${signS.text}".`); }

  // ---- colours: "change the roofs to red", "make it blue", "red roofs"
  const touched = new Set<string>();
  const colorText = addClause ? t.replace(addClause, ' ') : t; // colours inside an "add ..." clause belong to the new subject
  for (const s of [target, ...intent.subjects.filter((x) => x !== target)]) {
    if (addClause && s !== target && !current.subjects.some((c) => c.id === s.id)) continue;
    for (const rc of roleColors(colorText, R(s))) {
      if (s !== target && rc.role in R(target).colors) continue; // the target owns that role
      s.colors[rc.role] = rc.color;
      if (!touched.has(rc.role)) changes.push(`${cap(rc.role)} colour → ${colorName(rc.color)}.`);
      touched.add(rc.role);
    }
  }
  if (!touched.size) {
    const m = t.match(/\b(?:make|paint|turn|change|colou?r|recolou?r)\b\s+(?:it|the whole thing|everything|the \w+|this)?\s*(?:to\s+|into\s+)?([a-z]+(?: [a-z]+)?)\b/);
    if (m) {
      const hit = COLOR_WORDS.find(([cw]) => cw === m[1]) ?? COLOR_WORDS.find(([cw]) => cw === m[1].split(' ')[0]);
      if (hit) { target.colors[mainRole(R(target))] = hit[1]; changes.push(`${cap(mainRole(R(target)))} colour → ${colorName(hit[1])}.`); }
    }
  }

  if (!changes.length) {
    return { intent: null, changes: [], isNew: false, clarification: `I wasn't sure how to change the design from that. Try things like "make the towers taller", "change the roof to red", "remove the windows", "make it cheaper", "keep it under $50", "add a small tree on the right", or "use only the bricks I own".` };
  }
  return { intent, changes, action, isNew: false };
}

export const DECORATIVE = ['windows', 'chimney', 'battlements', 'keep', 'lights', 'spoiler', 'fin', 'antenna', 'collar', 'tail', 'rails', 'goals', 'hat', 'cabin', 'roofs', 'smooth'];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
