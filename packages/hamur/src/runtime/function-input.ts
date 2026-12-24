import { SERVER_INPUT_TYPES } from "../app/payload.ts"
import { MAX_SEND_CONTEXT } from "../app/server-function.ts"
import { parse } from "../shared/parse.ts"
import { MAX_INPUT_DEPTH, MAX_INPUT_REPEATS, type DecodeGuard, type PayloadTypes } from "../shared/payload-types.ts"

/**
 * The guard of one parse of a handler call's input: it refuses a value deeper than `MAX_INPUT_DEPTH`, a `$R` that names
 * a value still being read, and `$R` references that add more than `MAX_INPUT_REPEATS` values when the value is walked
 * as a tree. The trees of settled `$Q` values share its counts.
 */
export function boundInput(): DecodeGuard {
  let depth = 0
  let deepest = 0
  let walked = 0
  let repeats = 0
  return (read, refs) => {
    /** Each value a ref stands for, once read: how many values it is as a tree, and how many levels deep. */
    const sizes: number[] = []
    const heights: number[] = []
    return (v) => {
      if (v === null || typeof v !== "object") {
        walked++
        return v
      }
      if (Array.isArray(v) && v[0] === "$R") {
        const value = read(v)
        const id = v[1] as number
        const size = sizes[id]
        if (size === undefined) throw new TypeError(`Serializer reference ${id} names a value still being read`)
        walked += size
        repeats += size
        if (repeats > MAX_INPUT_REPEATS)
          throw new TypeError(`Serializer references repeat more than ${MAX_INPUT_REPEATS} values`)
        const reach = depth + heights[id]!
        if (reach > MAX_INPUT_DEPTH) throw new TypeError(`Serializer value nested deeper than ${MAX_INPUT_DEPTH}`)
        deepest = Math.max(deepest, reach)
        return value
      }
      walked++
      if (++depth > MAX_INPUT_DEPTH) throw new TypeError(`Serializer value nested deeper than ${MAX_INPUT_DEPTH}`)
      const at = refs.length
      const start = walked
      const outer = deepest
      deepest = depth
      const value = read(v)
      if (refs.length > at) {
        sizes[at] = walked - start + 1
        heights[at] = deepest - depth + 1
      }
      deepest = Math.max(outer, deepest)
      depth--
      return value
    }
  }
}

/** What the server parses from a handler call: `SERVER_INPUT_TYPES` within the bounds of `boundInput`. */
export const BOUNDED_INPUT_TYPES: PayloadTypes = { ...SERVER_INPUT_TYPES, guard: boundInput }

const CONTEXT_TYPES: PayloadTypes = { reducers: new Map(), revivers: new Map(), guard: boundInput }

/** The `x-hamur-context` value as an object; `undefined` for a value that is not one, or one past the bounds of a handler's input. */
export function decodeSendContext(text: string): Record<string, unknown> | undefined {
  if (text.length > MAX_SEND_CONTEXT || !/^[A-Za-z0-9_-]*$/.test(text)) return undefined
  try {
    const binary = atob(text.replace(/-/g, "+").replace(/_/g, "/"))
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
    const value = parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes), undefined, CONTEXT_TYPES)
    if (typeof value !== "object" || value === null || Object.getPrototypeOf(value) !== Object.prototype)
      return undefined
    return value as Record<string, unknown>
  } catch {
    return undefined
  }
}
