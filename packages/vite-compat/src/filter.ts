import { isAbsolute, posix } from "node:path"
import { slashPath } from "hamur/kit"
import type { HookOrder, ObjectHook, StringFilter } from "./types.ts"

export interface Hook<T> {
  handler: T
  order?: "pre" | "post"
  filter?: { id?: StringFilter; code?: StringFilter }
}

/** A hook as Vite takes it, a function or `{ handler, order, filter }`; `undefined` when the plugin has none. */
export function hookOf<T>(value: ObjectHook<T> | unknown): Hook<T> | undefined {
  if (typeof value === "function") return { handler: value as T }
  if (value === null || typeof value !== "object" || typeof (value as { handler?: unknown }).handler !== "function")
    return undefined
  const { handler, order, filter } = value as { handler: T; order?: HookOrder; filter?: Hook<T>["filter"] }
  return { handler, ...(order === "pre" || order === "post" ? { order } : {}), ...(filter ? { filter } : {}) }
}

const list = <T>(value: T | T[] | undefined): T[] => (value === undefined ? [] : Array.isArray(value) ? value : [value])

function parts(filter: StringFilter): { include: Array<string | RegExp>; exclude: Array<string | RegExp> } {
  if (typeof filter === "string" || filter instanceof RegExp || Array.isArray(filter))
    return { include: list(filter), exclude: [] }
  return { include: list(filter.include), exclude: list(filter.exclude) }
}

function test(pattern: RegExp, text: string): boolean {
  pattern.lastIndex = 0
  return pattern.test(text)
}

/**
 * A Vite 6.3 hook filter as a predicate. An id is matched written with `/`, as Vite writes it. A string is a `Bun.Glob` for an
 * id (a relative one from `root`) and a substring for code; `exclude` wins, and an empty `include` lets everything else through.
 */
export function compileFilter(
  filter: StringFilter | undefined,
  kind: "id" | "code",
  root: string,
): ((text: string) => boolean) | undefined {
  if (filter === undefined) return undefined
  const { include, exclude } = parts(filter)
  const one = (pattern: string | RegExp): ((text: string) => boolean) => {
    if (pattern instanceof RegExp)
      return kind === "id" ? (text) => test(pattern, slashPath(text)) : (text) => test(pattern, text)
    if (kind === "code") return (text) => text.includes(pattern)
    const glob = new Bun.Glob(
      isAbsolute(pattern) || pattern.startsWith("*") ? pattern : posix.join(slashPath(root), pattern),
    )
    return (text) => glob.match(slashPath(text))
  }
  const included = include.map(one)
  const excluded = exclude.map(one)
  return (text) => !excluded.some((match) => match(text)) && (!included.length || included.some((match) => match(text)))
}

/**
 * The `RegExp` a Bun `onResolve`/`onLoad` or `addTransform` filter can take for `filter`: its include patterns when all are `RegExp`s without flags, else `/.*\/`.
 * `separator` is the one of the paths Bun matches it against: a `RegExp` written for ids with `/` cannot match a path with `\`, so the handler's own test narrows it.
 */
export function narrowest(filter: StringFilter | undefined, separator = "/"): RegExp {
  if (filter === undefined || separator === "\\") return /.*/
  const { include } = parts(filter)
  if (
    !include.length ||
    !include.every((pattern) => pattern instanceof RegExp && pattern.flags.replace(/[gy]/g, "") === "")
  )
    return /.*/
  const patterns = include as RegExp[]
  if (patterns.length > 1 && patterns.some((pattern) => /\\[1-9]|\\k</.test(pattern.source))) return /.*/
  return patterns.length === 1
    ? new RegExp(patterns[0]!.source)
    : new RegExp(patterns.map((pattern) => `(?:${pattern.source})`).join("|"))
}
