// What the five frameworks' Signature Pad tests share: one stroke and lucide's paths.

export const stroke = {
  pointerType: 'mouse' as const,
  points: [
    { x: 20, y: 60, pressure: 0.5 },
    { x: 80, y: 30, pressure: 0.5 },
    { x: 140, y: 70, pressure: 0.5 },
  ],
}

export const button = { variant: 'ghost', size: 'icon-xs' } as const

export const icons = {
  undo: ['M9 14 4 9l5-5', 'M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11'],
  redo: ['m15 14 5-5-5-5', 'M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13'],
  clear: [
    'M21 21H8a2 2 0 0 1-1.42-.587l-3.994-3.999a2 2 0 0 1 0-2.828l10-10a2 2 0 0 1 2.829 0l5.999 6a2 2 0 0 1 0 2.828L12.834 21',
    'm5.082 11.09 8.828 8.828',
  ],
}
