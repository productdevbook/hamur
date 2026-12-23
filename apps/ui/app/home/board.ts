/** A whole keyboard, row by row: the home page's (`Hero.tsx`) and its share card's (`scripts/og/cards.ts`). */

/** A key's name in the tables, its width and its legend; one with no name is on no table. */
export type Key = [name: string, width?: number, legend?: string] | null

const letters = (row: string): Key[] => [...row].map((key) => [key])

export const MAIN: Key[][] = [
  [['Escape'], ...letters('1234567890-='), ['Backspace', 2]],
  [['Tab', 1.5], ...letters('QWERTYUIOP[]'), ['\\', 1.5]],
  [['', 1.75, 'Caps'], ...letters("ASDFGHJKL;'"), ['Enter', 2.25]],
  [['Shift', 2.25], ...letters('ZXCVBNM,./'), ['Shift', 2.75]],
  [
    ['Control', 1.25],
    ['Alt', 1.25],
    ['Meta', 1.25],
    ['Space', 6.25],
    ['Meta', 1.25],
    ['Alt', 1.25],
    ['', 1.25, 'Fn'],
    ['Control', 1.25],
  ],
]
export const SIDE: Key[][] = [
  [['Home'], ['PageUp']],
  [['End'], ['PageDown']],
  [['Delete'], null],
  [null, ['ArrowUp'], null],
  [['ArrowLeft'], ['ArrowDown'], ['ArrowRight']],
]
