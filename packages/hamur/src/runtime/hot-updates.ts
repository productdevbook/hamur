import { appGlobal } from "../shared/app-id.ts"
import { codeTokens, sameCode } from "./module-code.ts"

/** The module `hamur dev` rewrites to make Bun read the changes it kept; an update that holds only it changes nothing in the page. */
export const DEV_TICK_FILE = "__tick.ts"

/** The global the tick module names; an update's module that is in `DEV_TICK_FILE` and holds this name is the tick, which an app file named alike does not. */
export const devTickKey = (appId?: string): string => appGlobal("DevTick", appId)

/** Bun hands the modules of each hot update to this function of `globalThis`, and emits `bun:beforeUpdate` before it returns. */
const HMR_UPDATE = Symbol.for("bun:hmr")

/** Bun's watcher can report one save as two events; the second reaches the page within this many ms of the update the first made. */
const DUPLICATE_MS = 1000

type Update = (modules: Record<string, unknown>, ...rest: unknown[]) => unknown

/** Puts `make(bun)` in front of Bun's update function, whether it is set yet or not; `stop` leaves that function as it was. */
function intercept(make: (bun: Update) => Update): { stop(): void } {
  const scope = globalThis as unknown as Record<symbol, unknown>
  let inner: Update | undefined
  let ours: unknown
  const wrap = (bun: Update) => {
    inner = bun
    return (ours = make(bun))
  }
  const original = scope[HMR_UPDATE]
  if (typeof original === "function") scope[HMR_UPDATE] = wrap(original as Update)
  else
    Object.defineProperty(scope, HMR_UPDATE, {
      configurable: true,
      enumerable: true,
      get: () => undefined,
      set(value: unknown) {
        Object.defineProperty(scope, HMR_UPDATE, {
          configurable: true,
          enumerable: true,
          writable: true,
          value: typeof value === "function" ? wrap(value as Update) : value,
        })
      },
    })
  return {
    stop() {
      if (inner === undefined) delete scope[HMR_UPDATE]
      else if (scope[HMR_UPDATE] === ours) scope[HMR_UPDATE] = inner
    },
  }
}

/**
 * Tells, to a `bun:beforeUpdate` listener, whether the update Bun starts changes nothing: the tick module alone, or the
 * second event of one save, with the code the update just before it ran. Saving the same code again later is an update
 * like any other. An update that did not pass through Bun's function is not idle. `stop` leaves that function as it was.
 */
export function followHotUpdates(): { idle(): boolean; stop(): void } {
  let previous: { codes: Map<string, string>; at: number } | undefined
  let idle = false
  const { stop } = intercept((bun) => (modules: Record<string, unknown>, ...rest: unknown[]) => {
    const codes = new Map<string, string>()
    for (const [id, module] of Object.entries(modules)) {
      const code = String(module)
      if (!id.endsWith(`/${DEV_TICK_FILE}`) || !code.includes(devTickKey())) codes.set(id, code)
    }
    const now = performance.now()
    idle =
      codes.size === 0 ||
      (previous !== undefined &&
        now - previous.at < DUPLICATE_MS &&
        [...codes].every(([id, code]) => previous!.codes.get(id) === code))
    if (codes.size > 0) previous = { codes, at: now }
    try {
      return bun.call(globalThis, modules, ...rest)
    } finally {
      idle = false
    }
  })
  return { idle: () => idle, stop }
}

/** The tokens of a module Bun sends: its imports, its exports and its function, as the bundle writes them. */
const shape = (module: unknown): string[] | undefined =>
  Array.isArray(module)
    ? codeTokens(
        `[${module.map((part) => (typeof part === "function" ? String(part) : String(JSON.stringify(part)))).join(",")}]`,
      )
    : undefined

/**
 * A request for a page whose build failed makes Bun's dev server build the whole page again and send the open pages every module
 * that did not fail, also those nobody changed, which would run the framework and the UI library a second time. A module with
 * the code the page has, written in `bundle` (the text of the script the page loaded) or sent by an earlier update, is left
 * out of the update; until `bundle` is read, none is. See oven-sh/bun#51235.
 */
export function skipUnchangedModules(bundle: Promise<string>): { stop(): void } {
  let initial: string | undefined
  bundle.then(
    (text) => (initial = text),
    () => undefined,
  )
  const current = new Map<string, string[]>()
  const had = (id: string, tokens: string[]): string[] | undefined => {
    const sent = current.get(id)
    if (sent !== undefined || initial === undefined) return sent
    const key = `${JSON.stringify(id)}: [`
    const at = initial.indexOf(key)
    return at < 0 ? undefined : codeTokens(initial, at + key.length - 1, tokens.length)
  }
  return intercept((bun) => (modules: Record<string, unknown>, ...rest: unknown[]) => {
    const changed: Record<string, unknown> = {}
    for (const [id, module] of Object.entries(modules)) {
      const tokens = shape(module)
      const before = tokens && had(id, tokens)
      if (tokens && before && sameCode(tokens, before)) continue
      // A deleted page belongs to the old route table. Its replacement arrives with the document.
      if (tokens?.includes("\0__hamurRemovedPage")) continue
      // A new reads declaration belongs to the next route tree. The runner reloads the document
      // when it publishes that tree. Never run this component against the old payload in between.
      const reads = tokens?.find(
        (token, i) => tokens[i - 2] === "\0__hamurReads" && /^"hamur:reads:[a-f0-9]+"$/.test(token),
      )
      if (reads && !initial?.includes(reads)) {
        if (!initial) location.reload()
        continue
      }
      if (tokens) current.set(id, tokens)
      changed[id] = module
    }
    return bun.call(globalThis, changed, ...rest)
  })
}
