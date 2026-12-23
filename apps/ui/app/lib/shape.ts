/**
 * The shape of a part that is still on its way, as one line of text:
 * `143,24;a0,0,42,24;r20,2,20,20;l52,8,91,9` is its size, then a letter and a box for each thing in it.
 * A key block (`g`) also has its columns, its keys and the gap between them. `scripts/ui/docs/shapes.ts`
 * measures the lines in a browser and writes them to `lib/shapes/`.
 */
export const KINDS = {
  c: 'cap',
  r: 'round',
  g: 'cells',
  w: 'well',
  p: 'plate',
  o: 'plate ring',
  a: 'rail',
  l: 'line',
  u: 'rule',
  i: 'icon',
  m: 'pic',
} as const

export interface ShapePart {
  kind: (typeof KINDS)[keyof typeof KINDS]
  left: number
  top: number
  width: number
  height: number
  cells?: { columns: number; count: number; gap: number }
}

export interface Shape {
  width: number
  height: number
  parts: ShapePart[]
}

export function readShape(text: string): Shape {
  const [size, ...rest] = text.split(';')
  const [width, height] = size.split(',').map(Number)
  return {
    width,
    height,
    parts: rest.map((part) => {
      const [left, top, w, h, columns, count, gap] = part.slice(1).split(',').map(Number)
      return {
        kind: KINDS[part[0] as keyof typeof KINDS],
        left,
        top,
        width: w,
        height: h,
        ...(columns && { cells: { columns, count, gap } }),
      }
    }),
  }
}

/** The first of `shapes`, widest first, that fits in `room` pixels, or the narrowest. */
export const fitting = (shapes: readonly string[], room: number) =>
  shapes.find((shape) => Number.parseInt(shape) <= room) ?? shapes.at(-1)!
