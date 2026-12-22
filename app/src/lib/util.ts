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

export const PENDING_PROMPT_KEY = 'kitmi:pendingPrompt';

/** Physical size: 1 stud = 8 mm, 1 brick layer = 9.6 mm. */
export const cm = (studs: number) => (studs * 0.8).toFixed(1);
export const cmH = (layers: number) => (layers * 0.96).toFixed(1);
