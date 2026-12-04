export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

/** Bruls, Huizing and van Wijk's squarified layout: one rectangle per value, in input order, tiling `area` by value with rows as square as the next value allows. */
export function squarify(values: readonly number[], area: Rect): Rect[] {
  const rects: Rect[] = values.map(() => ({ x: area.x, y: area.y, w: 0, h: 0 }))
  const order = values
    .map((value, index) => ({ value, index }))
    .filter((item) => item.value > 0)
    .sort((a, b) => b.value - a.value || a.index - b.index)
  let total = order.reduce((sum, item) => sum + item.value, 0)
  let { x, y, w, h } = area
  if (total <= 0 || w <= 0 || h <= 0) return rects

  const worst = (largest: number, smallest: number, sum: number, side: number) =>
    Math.max((side * side * largest) / (sum * sum), (sum * sum) / (side * side * smallest))

  let start = 0
  while (start < order.length) {
    const side = Math.min(w, h)
    const unit = (w * h) / total
    const largest = order[start]!.value * unit
    let end = start + 1
    let sum = largest
    let ratio = worst(largest, largest, sum, side)
    while (end < order.length) {
      const next = order[end]!.value * unit
      const candidate = worst(largest, next, sum + next, side)
      if (candidate > ratio) break
      sum += next
      ratio = candidate
      end++
    }
    const row = order.slice(start, end)
    const rowValue = row.reduce((s, item) => s + item.value, 0)
    const horizontal = w >= h
    const thickness = sum / side
    let offset = 0
    for (const item of row) {
      const length = (item.value / rowValue) * side
      rects[item.index] = horizontal
        ? { x, y: y + offset, w: thickness, h: length }
        : { x: x + offset, y, w: length, h: thickness }
      offset += length
    }
    if (horizontal) {
      x += thickness
      w -= thickness
    } else {
      y += thickness
      h -= thickness
    }
    total -= rowValue
    start = end
  }
  return rects
}
