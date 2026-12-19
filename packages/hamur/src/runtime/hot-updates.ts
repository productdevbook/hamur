import { appGlobal } from "../shared/app-id.ts"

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
