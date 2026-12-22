import { responseToIntent } from '../engine/designer';
import { generateDesign, type DesignResult } from '../engine/generate';
import { emptyInventory } from '../engine/inventory';
import { DEFAULT_PRICING } from '../engine/pricing';
import type { DesignIntent } from '../engine/types';
import bakery from '../assets/ideas/bakery.json';
import foxtruck from '../assets/ideas/foxtruck.json';
import otter from '../assets/ideas/otter.json';
import rabbit from '../assets/ideas/rabbit.json';
import redpandalog from '../assets/ideas/redpandalog.json';
import tractor from '../assets/ideas/tractor.json';
import tudor from '../assets/ideas/tudor.json';
import van from '../assets/ideas/van.json';
import bakeryImg from '../assets/ideas/bakery.webp';
import foxtruckImg from '../assets/ideas/foxtruck.webp';
import otterImg from '../assets/ideas/otter.webp';
import rabbitImg from '../assets/ideas/rabbit.webp';
import redpandalogImg from '../assets/ideas/redpandalog.webp';
import tractorImg from '../assets/ideas/tractor.webp';
import tudorImg from '../assets/ideas/tudor.webp';
import vanImg from '../assets/ideas/van.webp';

/**
 * Example builds: saved answers from live runs of the AI designer (docs/review, docs/testing), rebuilt here by the
 * engine. `pieces` is what the engine builds from each answer; engine changes that move it fail src/lib/ideas.test.ts.
 */
export interface Idea { id: string; prompt: string; pieces: number; picture: string; answer: unknown }
export const IDEAS_DESIGNER = 'ChatGPT (Codex)';
export const IDEAS: Idea[] = [
  { id: 'foxtruck', prompt: 'A cute food truck run by a fox, selling ice cream', pieces: 159, picture: foxtruckImg, answer: foxtruck },
  { id: 'redpandalog', prompt: 'A sleepy red panda peeking out of a hollow log', pieces: 311, picture: redpandalogImg, answer: redpandalog },
  { id: 'bakery', prompt: 'A cozy corner bakery with a striped awning and flower boxes', pieces: 372, picture: bakeryImg, answer: bakery },
  { id: 'tudor', prompt: 'A 600 piece Tudor style home with a tall brick chimney', pieces: 564, picture: tudorImg, answer: tudor },
  { id: 'van', prompt: 'A lemon yellow delivery van that rolls, with an open hatch', pieces: 89, picture: vanImg, answer: van },
  { id: 'otter', prompt: 'A sleepy otter draped over an open yellow canoe', pieces: 134, picture: otterImg, answer: otter },
  { id: 'tractor', prompt: 'A small red tractor on a farm patch with a scarecrow', pieces: 142, picture: tractorImg, answer: tractor },
  { id: 'rabbit', prompt: 'A sleepy grey rabbit tucked into a green teacup', pieces: 168, picture: rabbitImg, answer: rabbit },
];

export const ideaIntent = (i: Idea): DesignIntent => responseToIntent(i.answer, null).intent!;

const built = new Map<string, DesignResult>();
export function buildIdea(i: Idea): DesignResult {
  let r = built.get(i.id);
  if (!r) built.set(i.id, r = generateDesign(ideaIntent(i), emptyInventory(), DEFAULT_PRICING));
  return r;
}
