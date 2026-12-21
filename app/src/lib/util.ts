export const money = (n: number) => (Number.isFinite(n) ? `$${n.toFixed(2)}` : '—');
export const pct = (n: number) => (Number.isFinite(n) ? `${(n * 100).toFixed(0)}%` : '—');

export function download(filename: string, text: string, type = 'text/plain') {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const PENDING_PROMPT_KEY = 'kitwright:pendingPrompt';

/** Physical size: 1 stud = 8 mm, 1 brick layer = 9.6 mm. */
export const cm = (studs: number) => (studs * 0.8).toFixed(1);
export const cmH = (layers: number) => (layers * 0.96).toFixed(1);

export const EXAMPLES = [
  'Build me a small medieval castle with two towers, blue roofs, and a drawbridge for under $75.',
  'Create a green turtle with a tiny red house on its back',
  'Design a red sports car with black wheels',
  'Make a spaceship using only the bricks I already own',
  'Create a miniature soccer stadium using my existing building sets and no more than $30 in additional pieces',
  'Build a small green turtle wearing a red hat',
  'A cozy two-story house with a blue roof and a tree on the right',
  'A name sign that says "MAYA" with pink letters',
  'A white sailboat with a tan deck',
  'A robot with red eyes next to a small tower',
];
