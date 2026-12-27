/**
 * Centralized Asset & Action Registry shared by:
 * - Gemini Visual Director prompt
 * - Storyboard schema validator
 * - Remotion Whiteboard renderer
 */

export const PALETTE = {
  navy: { stroke: '#1e293b', fill: '#dbeafe' },
  blue: { stroke: '#1d4ed8', fill: '#bfdbfe' },
  red: { stroke: '#b91c1c', fill: '#fecaca' },
  green: { stroke: '#15803d', fill: '#bbf7d0' },
  orange: { stroke: '#c2410c', fill: '#fed7aa' },
  purple: { stroke: '#7e22ce', fill: '#e9d5ff' },
  teal: { stroke: '#0f766e', fill: '#99f6e4' },
  black: { stroke: '#111827', fill: '#f3f4f6' },
  gray: { stroke: '#475569', fill: '#e2e8f0' },
  amber: { stroke: '#b45309', fill: '#fef08a' },
};

export const SUPPORTED_COLORS = new Set(Object.keys(PALETTE));

export const SUPPORTED_ICON_CATEGORIES = {
  cs: [
    'cpu', 'ram', 'hard-disk', 'computer', 'laptop', 'client', 'server', 'database',
    'cloud', 'router', 'mobile', 'file', 'folder', 'app', 'microchip', 'os', 'packet',
  ],
  science: [
    'cell', 'plant-cell', 'animal-cell', 'brain', 'heart', 'lungs', 'dna',
    'atom', 'molecule', 'solar-system', 'battery', 'circuit', 'magnet',
    'microscope', 'tree', 'sun', 'leaf', 'planet',
  ],
  general: [
    'car', 'person', 'teacher', 'student', 'book', 'calendar', 'clock',
    'factory', 'building', 'money', 'document', 'gear', 'lock',
  ],
};

export const SUPPORTED_ICON_KEYS = new Set([
  ...SUPPORTED_ICON_CATEGORIES.cs,
  ...SUPPORTED_ICON_CATEGORIES.science,
  ...SUPPORTED_ICON_CATEGORIES.general,
]);

export const SUPPORTED_ACTOR_KINDS = new Set([
  'icon',
  'layered-svg',
  'custom-svg',
  'schematic',
  'neural-net',
  'process-queue',
  'db-table',
  'chart',
  'table',
  'equation',
  'array',
  'shape',
  'timeline',
  'venn',
  'number-line',
  'text',
]);

export const SUPPORTED_SLOTS = new Set([
  'center',
  'left',
  'right',
  'top',
  'bottom',
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
  'sequence',
  'cycle',
  'grid',
]);

export const SUPPORTED_ACTIONS = new Set([
  'draw',
  'appear',
  'write',
  'reveal',
  'fade-in',
  'highlight',
  'underline',
  'circle-emphasis',
  'move',
  'connect',
  'flow',
  'trace-path',
  'fill',
  'transform',
  'compare',
  'zoom',
  'camera-focus',
  'pan',
  'clear',
  'exit',
  'plot',
  'swap',
  'grow',
  'shrink',
  'rotate',
  'orbit',
  'merge',
  'split',
  'shatter',
]);

export const SAFE_SVG_TAGS = new Set(['g', 'path', 'circle', 'rect', 'line', 'polygon', 'ellipse', 'text']);

export const SAFE_SVG_ATTRS = new Set([
  'd', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'width', 'height',
  'x1', 'y1', 'x2', 'y2', 'points', 'fill', 'fillOpacity', 'stroke', 'strokeWidth',
  'strokeDasharray', 'strokeLinecap', 'strokeLinejoin', 'opacity', 'fontSize', 'fontWeight', 'textAnchor', 'transform',
]);
