import type { DesignIntent, Relation, Subject, SubjectType } from './types';
import { COLORS, COLOR_WORDS, colorName } from './catalog';
import { RECIPES, RECIPE_BY_TYPE } from './templates';
import { TRADEMARK_HINTS, blankIntent, describeSubject, type ParseOutcome } from './parser';

/**
 * Contract between an optional language model and the deterministic engine.
 *
 * The model never produces bricks, prices or instructions. It only fills in an `AiPlan` (below),
 * which `planToOutcome` checks against the recipe catalogue: unknown subjects, roles, parameters,
 * features and colours are dropped with a note, and numbers are clamped to each recipe's ranges.
 * Everything downstream (geometry, validation, pricing) is the same code the rule-based parser feeds.
 */

export type AiAction = 'new' | 'edit' | 'clarify' | 'build_from_owned' | 'show_missing' | 'show_parts' | 'show_instructions';

export interface AiSubject {
  type: SubjectType;
  scale: number;
  relation: 'primary' | Relation;
  label: string;
  text: string;
  colors: { role: string; color: string }[];
  params: { name: string; value: number }[];
  features: { name: string; enabled: boolean }[];
}

export interface AiPlan {
  action: AiAction;
  clarification: string;
  subjects: AiSubject[];
  mode: DesignIntent['mode'];
  budget: number; // 0 = no budget
  budgetScope: 'total' | 'additional';
  allowColorSubstitution: boolean;
  smoothTops: boolean;
  unsupported: string[];
  summary: string;
}

const SUBJECT_TYPES = RECIPES.map((r) => r.type);

/** JSON Schema for the plan. Strict-mode friendly: every object closed, every field required, no open maps. */
export const AI_PLAN_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['action', 'clarification', 'subjects', 'mode', 'budget', 'budgetScope', 'allowColorSubstitution', 'smoothTops', 'unsupported', 'summary'],
  properties: {
    action: { type: 'string', enum: ['new', 'edit', 'clarify', 'build_from_owned', 'show_missing', 'show_parts', 'show_instructions'] },
    clarification: { type: 'string' },
    subjects: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['type', 'scale', 'relation', 'label', 'text', 'colors', 'params', 'features'],
        properties: {
          type: { type: 'string', enum: SUBJECT_TYPES },
          scale: { type: 'number' },
          relation: { type: 'string', enum: ['primary', 'on', 'left', 'right', 'front', 'behind'] },
          label: { type: 'string' },
          text: { type: 'string' },
          colors: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['role', 'color'], properties: { role: { type: 'string' }, color: { type: 'string' } } } },
          params: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['name', 'value'], properties: { name: { type: 'string' }, value: { type: 'number' } } } },
          features: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['name', 'enabled'], properties: { name: { type: 'string' }, enabled: { type: 'boolean' } } } },
        },
      },
    },
    mode: { type: 'string', enum: ['market', 'owned', 'hybrid'] },
    budget: { type: 'number' },
    budgetScope: { type: 'string', enum: ['total', 'additional'] },
    allowColorSubstitution: { type: 'boolean' },
    smoothTops: { type: 'boolean' },
    unsupported: { type: 'array', items: { type: 'string' } },
    summary: { type: 'string' },
  },
} as const;

/** System prompt: the catalogue the model may choose from. Stable text (good for prompt caching). */
export function buildSystemPrompt(): string {
  const recipes = RECIPES.map((r) => {
    const params = Object.entries(r.paramRanges).map(([k, [lo, hi]]) => `${k} ${lo}-${hi} (default ${r.params[k]})`).join(', ');
    const roles = Object.entries(r.colors).map(([k, c]) => `${k}=${colorName(c)}`).join(', ');
    const feats = Object.entries(r.features).map(([k, v]) => `${k}${v ? '' : ' (off by default)'}`).join(', ');
    return `- ${r.type} (${r.label}; nouns: ${r.words.join(', ')})\n  colour roles: ${roles}\n  params: ${params || 'none'}\n  features: ${feats || 'none'}`;
  }).join('\n');
  return [
    'You turn a customer\'s request for a custom brick-built model into a structured plan for a deterministic brick engine.',
    'The engine can only build the subject types listed below, using only their listed colour roles, params and features. It builds the geometry, picks real bricks, checks stability and prices the kit; you only choose from the catalogue.',
    '',
    'Rules:',
    '- action "new" for a fresh request, "edit" to change the current design (return the COMPLETE updated design, not a diff), "clarify" when nothing buildable was asked for (put a short helpful question in clarification), "build_from_owned" when the user wants the best design from the bricks they own without naming a subject, "show_missing" / "show_parts" / "show_instructions" when they only ask to see those (return the current design unchanged).',
    '- The first subject has relation "primary". Each extra subject is placed relative to the primary: "on" (on top of it), "left", "right", "front" or "behind".',
    '- scale: 0.6 tiny, 0.75 small, 1 normal, 1.35 large, 1.7 huge (allowed 0.5-2). A subject sitting "on" another is usually 0.6-0.75.',
    '- Colours must be names from the colour list. Only include colours, params and features the user asked for or implied; defaults fill in the rest.',
    '- text is only for the sign subject (letters A-Z, digits, & + and the ♥ glyph, max 12 characters); otherwise use "".',
    '- mode: "market" = complete kit (default), "owned" = only bricks the user owns, "hybrid" = their bricks first, buy the rest.',
    '- budget in US dollars, 0 if none. budgetScope "additional" when the limit is on extra pieces to buy, else "total".',
    '- allowColorSubstitution true unless the user insists on exact colours.',
    '- smoothTops true when the user wants a smooth, tiled or studless finish on top surfaces (adds pieces); false otherwise. On edits keep the current value unless asked.',
    '- unsupported: things the user asked for that the catalogue cannot represent (e.g. dragon, minifigure, moat). Never approximate them with a different subject without saying so in summary.',
    '- Never reproduce trademarked characters, logos or licensed designs; build a generic original instead and say so in summary.',
    '- summary: one or two plain sentences describing what you understood or changed.',
    '',
    'Subject catalogue:',
    recipes,
    '',
    `Colours: ${COLORS.map((c) => c.name).join(', ')}.`,
  ].join('\n');
}

/** Compact, model-readable view of the current design (same shape the model returns). */
export function intentToPlanSubjects(intent: DesignIntent): AiSubject[] {
  return intent.subjects.map((s, i) => ({
    type: s.type, scale: s.scale, relation: i === 0 ? 'primary' : (s.relation ?? 'right'), label: s.label, text: s.text ?? '',
    colors: Object.entries(s.colors).map(([role, c]) => ({ role, color: colorName(c) })),
    params: Object.entries(s.params).map(([name, value]) => ({ name, value })),
    features: Object.entries(s.features).map(([name, enabled]) => ({ name, enabled })),
  }));
}

export function buildUserMessage(text: string, current: DesignIntent | null): string {
  if (!current) return `Request: ${text}`;
  const cur = { subjects: intentToPlanSubjects(current), mode: current.mode, budget: current.budget ?? 0, budgetScope: current.budgetScope ?? 'total', allowColorSubstitution: current.allowColorSubstitution, smoothTops: !!current.smoothTops };
  return `Current design (JSON):\n${JSON.stringify(cur)}\n\nRequest: ${text}`;
}

const lookupColor = (name: string) => {
  const n = name.trim().toLowerCase();
  return COLORS.find((c) => c.name.toLowerCase() === n)?.id ?? COLOR_WORDS.find(([w]) => w === n)?.[1];
};

let n = 0;
const newId = () => `a${++n}${Math.random().toString(36).slice(2, 6)}`;

/** Validate an untrusted plan against the catalogue and turn it into the same outcome the rule-based parser returns. */
export function planToOutcome(raw: unknown, current: DesignIntent | null, sourceText = ''): ParseOutcome {
  const plan = raw as Partial<AiPlan> | null;
  if (!plan || typeof plan !== 'object' || typeof plan.action !== 'string') throw new Error('AI reply was not a plan object');
  const notes: string[] = [];
  if (plan.action === 'clarify') return { intent: null, changes: [], clarification: str(plan.clarification) || 'Could you describe what you would like to build?', isNew: !current };
  if (plan.action === 'build_from_owned') return { intent: current ?? blankIntent(), changes: [], action: 'autoOwned', isNew: true };
  const view = ({ show_missing: 'showMissing', show_parts: 'showParts', show_instructions: 'showInstructions' } as const)[plan.action as 'show_missing'];
  if (view && current) return { intent: current, changes: [], action: view, isNew: false };

  const intent = blankIntent();
  intent.hollow = current?.hollow ?? true;
  intent.mode = (['market', 'owned', 'hybrid'] as const).includes(plan.mode as never) ? plan.mode! : 'market';
  intent.allowColorSubstitution = plan.allowColorSubstitution !== false;
  if (plan.smoothTops === true) intent.smoothTops = true;
  const budget = Number(plan.budget);
  if (Number.isFinite(budget) && budget > 0) { intent.budget = Math.round(budget * 100) / 100; intent.budgetScope = plan.budgetScope === 'additional' ? 'additional' : 'total'; }
  intent.unsupported = Array.isArray(plan.unsupported) ? plan.unsupported.map(str).filter(Boolean).slice(0, 8) : [];

  const subjects = Array.isArray(plan.subjects) ? plan.subjects.slice(0, 4) : [];
  for (const [i, ps] of subjects.entries()) {
    const recipe = RECIPE_BY_TYPE[ps?.type as SubjectType];
    if (!recipe) { notes.push(`Ignored an unknown subject type "${str(ps?.type)}".`); continue; }
    const prev = current?.subjects[i]?.type === recipe.type ? current.subjects[i] : undefined;
    const s: Subject = { id: prev?.id ?? newId(), type: recipe.type, scale: clamp(Number(ps.scale) || 1, 0.5, 2), colors: {}, params: {}, features: {}, label: str(ps.label).slice(0, 40) || recipe.label };
    for (const c of arr(ps.colors)) {
      if (!(c?.role in recipe.colors)) { notes.push(`${recipe.label} has no "${str(c?.role)}" colour; ignored.`); continue; }
      const id = lookupColor(str(c.color));
      if (id === undefined) { notes.push(`Unknown colour "${str(c.color)}"; kept the default ${c.role}.`); continue; }
      s.colors[c.role] = id;
    }
    for (const p of arr(ps.params)) {
      const range = recipe.paramRanges[p?.name];
      if (!range) { notes.push(`${recipe.label} has no "${str(p?.name)}" setting; ignored.`); continue; }
      const v = Math.round(Number(p.value));
      if (!Number.isFinite(v)) continue;
      const cv = clamp(v, range[0], range[1]);
      if (cv !== v) notes.push(`${p.name} limited to ${cv} (allowed ${range[0]}–${range[1]}).`);
      s.params[p.name] = cv;
    }
    for (const f of arr(ps.features)) {
      if (!(f?.name in recipe.features)) { notes.push(`${recipe.label} has no "${str(f?.name)}" feature; ignored.`); continue; }
      s.features[f.name] = f.enabled === true;
    }
    if (recipe.type === 'sign') s.text = (str(ps.text).toUpperCase().replace(/[^A-Z0-9&+♥ ]/g, '').trim().slice(0, 12)) || 'HI';
    if (intent.subjects.length > 0) {
      s.attachTo = intent.subjects[0].id;
      s.relation = (['on', 'left', 'right', 'front', 'behind'] as const).includes(ps.relation as never) ? (ps.relation as Relation) : 'right';
    }
    intent.subjects.push(s);
  }
  if (!intent.subjects.length) {
    return { intent: null, changes: [], clarification: str(plan.clarification) || 'I couldn\'t find a subject I know how to build in that. Try a castle, house, car, boat, robot, heart or a name sign.', isNew: !current };
  }
  const tm = TRADEMARK_HINTS.filter((w) => sourceText.toLowerCase().includes(w));
  if (tm.length) intent.notes.push(`Request references trademarked/licensed names (${tm.join(', ')}). We generate generic, original designs only and do not reproduce logos or characters.`);

  const isNew = plan.action === 'new' || !current;
  const changes = [str(plan.summary) || `Understood: ${describeSubject(intent.subjects[0])}.`];
  if (intent.unsupported.length) changes.push(`Not supported yet: ${intent.unsupported.join(', ')} — left out of the model rather than faked.`);
  return { intent, changes: [...changes, ...notes.slice(0, 4)], isNew };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const str = (v: unknown) => (typeof v === 'string' ? v : '');
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const arr = (v: unknown): any[] => (Array.isArray(v) ? v : []);
