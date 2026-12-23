/**
 * The opening camera, shared by the 3D viewer (first render and Reset view) and the engine's visibility check,
 * so what the check measures is what the buyer sees first. Directions point from the model towards the camera.
 */
export type ViewName = 'three-quarter' | 'front' | 'side' | 'top';
export const VIEW_NAMES: ViewName[] = ['three-quarter', 'front', 'side', 'top'];
export const VIEW_DIRS: Record<ViewName, [number, number, number]> = {
  'three-quarter': [0.62, 0.55, 0.75], // south-east, above
  front: [0.06, 0.2, 1], // square to the south face, near eye level ("from the pavement", "from track level")
  side: [1, 0.2, 0.06], // square to the east face, near eye level
  top: [0.02, 1, 0.34], // from above, leaning south a little so raised layers show (flat pictures)
};
export const VIEW_LABEL: Record<ViewName, string> = { 'three-quarter': 'south-east, above', front: 'front (south), near eye level', side: 'side (east), near eye level', top: 'from above, a little from the south' };
export const viewOf = (v: unknown): ViewName => (VIEW_NAMES.includes(v as ViewName) ? (v as ViewName) : 'three-quarter');
