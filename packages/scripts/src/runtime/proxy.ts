export const QUEUE_LIMIT = 1000

interface Call {
  path: string[]
  args: unknown[]
}

export interface ScriptProxy<T> {
  proxy: T
  /** Runs the recorded calls against `root` in order, including any a call records while it runs; each one is logged on failure, none stops the rest. */
  replay(root: unknown): void
  drop(): void
}

export interface ProxyOptions {
  /** True while a call should be recorded: in the browser, from `awaitingLoad` until the script settles. */
  recording(): boolean
  /** The SDK once the script is loaded, else `undefined`. */
  live(): unknown
  warn?: ((message: string) => void) | undefined
}

type Holder = Record<string, unknown> | undefined

const walk = (root: unknown, path: readonly string[]): unknown => {
  let current = root
  for (const key of path) current = (current as Holder)?.[key]
  return current
}

function invoke(root: unknown, path: readonly string[], args: unknown[]): unknown {
  const parent = path.length === 0 ? undefined : walk(root, path.slice(0, -1))
  const fn = path.length === 0 ? root : (parent as Holder)?.[path.at(-1)!]
  return Reflect.apply(fn as (...args: unknown[]) => unknown, parent, args)
}

/** A function-target `Proxy` at any depth; a call is recorded until the script is loaded, then goes to the SDK. */
export function createProxy<T>({ recording, live, warn }: ProxyOptions): ScriptProxy<T> {
  let queue: Call[] = []
  let overflowed = false

  const record = (call: Call) => {
    queue.push(call)
    if (queue.length <= QUEUE_LIMIT) return
    queue.shift()
    if (!overflowed) {
      overflowed = true
      warn?.(
        `[scripts] the proxy queue holds ${QUEUE_LIMIT} calls and the script has not loaded; the oldest calls are dropped`,
      )
    }
  }

  const make = (path: string[]): unknown =>
    new Proxy(() => {}, {
      get(_, key) {
        if (typeof key === "symbol" || key === "then" || key === "toJSON") return undefined
        const next = [...path, key]
        const root = live()
        if (root === undefined) return make(next)
        const value = walk(root, next)
        return typeof value === "function" || (typeof value === "object" && value !== null) ? make(next) : value
      },
      apply(_, __, args) {
        const root = live()
        if (root !== undefined) return invoke(root, path, args)
        if (recording()) record({ path, args })
        return undefined
      },
    })

  return {
    proxy: make([]) as T,
    replay(root) {
      while (queue.length > 0) {
        const calls = queue
        queue = []
        for (const { path, args } of calls) {
          try {
            invoke(root, path, args)
          } catch (error) {
            warn?.(
              `[scripts] proxy call ${JSON.stringify(path.join("."))} threw: ${error instanceof Error ? error.message : String(error)}`,
            )
          }
        }
      }
      overflowed = false
    },
    drop() {
      queue = []
      overflowed = false
    },
  }
}
