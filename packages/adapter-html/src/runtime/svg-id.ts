import { currentState } from "../context.ts"

const counts = new WeakMap<object, number>()
const outside = {}

/** Counted per render, so the server's markup and a repaint's agree. */
export function svgInstanceId(): string {
  const render = currentState() ?? outside
  const count = counts.get(render) ?? 0
  counts.set(render, count + 1)
  return `svg${count}`
}
