export type HookFn = (...args: any[]) => unknown
export type HooksShape<T> = { [K in keyof T]: HookFn }

export interface Hooks<T extends HooksShape<T>> {
  hook<K extends keyof T>(name: K, fn: T[K]): () => void
  hookOnce<K extends keyof T>(name: K, fn: T[K]): () => void
  callHook<K extends keyof T>(name: K, ...args: Parameters<T[K]>): Promise<void>
  callHookParallel<K extends keyof T>(name: K, ...args: Parameters<T[K]>): Promise<void>
  removeHook<K extends keyof T>(name: K, fn: T[K]): void
}

interface Entry {
  fn: HookFn
  original: HookFn
}

const snapshots = new WeakMap<object, (name: PropertyKey) => Entry[]>()
const wrappers = new WeakMap<object, HookWrap>()
const watchers = new WeakMap<object, Array<(name: PropertyKey) => void>>()
const binders = new WeakMap<object, (fn: HookFn) => HookFn>()

/** Runs one hook call (`run`) and gives its promise back; the dev tools count and time calls through it. */
export type HookWrap = (name: string, run: () => Promise<void>) => Promise<void>

export interface HooksOptions {
  wrap?: HookWrap
}

const wrapped = (hooks: object, name: PropertyKey, run: () => Promise<void>): Promise<void> => {
  const wrap = wrappers.get(hooks)
  return wrap ? wrap(String(name), run) : run()
}

/** Runs `run` with each hook registered on `hooks` meanwhile called through `bind(fn)`; `removeHook` still finds it by `fn`. */
export async function bindingHooks<T extends HooksShape<T>, R>(
  hooks: Hooks<T>,
  bind: (fn: HookFn) => HookFn,
  run: () => Promise<R>,
): Promise<R> {
  const outer = binders.get(hooks)
  binders.set(hooks, bind)
  try {
    return await run()
  } finally {
    if (outer) binders.set(hooks, outer)
    else binders.delete(hooks)
  }
}

/** Runs the hooks in order, as `callHook` does, and returns what each returned; for hooks whose return value counts. */
export async function hookResults<T extends HooksShape<T>, K extends keyof T>(
  hooks: Hooks<T>,
  name: K,
  ...args: Parameters<T[K]>
): Promise<Awaited<ReturnType<T[K]>>[]> {
  const results: Awaited<ReturnType<T[K]>>[] = []
  await wrapped(hooks, name, async () => {
    for (const entry of snapshots.get(hooks)?.(name) ?? [])
      results.push((await entry.fn(...args)) as Awaited<ReturnType<T[K]>>)
  })
  return results
}

/** Calls `changed` each time a hook gains its first listener or loses its last. */
export function watchHooks(hooks: object, changed: (name: PropertyKey) => void): void {
  watchers.set(hooks, [...(watchers.get(hooks) ?? []), changed])
}

/** False only where a call of the hook is known to run nothing: it has no listener, and no wrap counts the call. */
export function mayRunHook(hooks: object, name: PropertyKey): boolean {
  return wrappers.has(hooks) || snapshots.get(hooks)?.(name).length !== 0
}

export function hasHook<T extends HooksShape<T>, K extends keyof T>(hooks: Hooks<T>, name: K): boolean {
  return hookCount(hooks, name) > 0
}

export function hookCount<T extends HooksShape<T>, K extends keyof T>(hooks: Hooks<T>, name: K): number {
  return snapshots.get(hooks)?.(name).length ?? 0
}

/** Calls `run` with each hook in order, so the caller can pass one hook's result to the next. */
export async function hookEach<T extends HooksShape<T>, K extends keyof T>(
  hooks: Hooks<T>,
  name: K,
  run: (hook: T[K]) => unknown,
): Promise<void> {
  await wrapped(hooks, name, async () => {
    for (const entry of snapshots.get(hooks)?.(name) ?? []) await run(entry.fn as T[K])
  })
}

export function createHooks<T extends HooksShape<T>>(options: HooksOptions = {}): Hooks<T> {
  // A call keeps the list it started with, including across awaits and removals by hookOnce.
  const registry = new Map<keyof T, Entry[]>()
  const { wrap } = options

  function add(name: keyof T, entry: Entry): () => void {
    const list = registry.get(name)
    if (list) registry.set(name, [...list, entry])
    else {
      registry.set(name, [entry])
      changed(name)
    }
    return () => remove(name, entry)
  }

  function remove(name: keyof T, entry: Entry): void {
    const list = registry.get(name)
    if (!list) return
    const index = list.indexOf(entry)
    if (index === -1) return
    if (list.length > 1) registry.set(name, list.toSpliced(index, 1))
    else {
      registry.delete(name)
      changed(name)
    }
  }

  function changed(name: keyof T): void {
    for (const watcher of watchers.get(hooks) ?? []) watcher(name)
  }

  function snapshot(name: keyof T): Entry[] {
    return registry.get(name) ?? []
  }

  async function serial(list: Entry[], args: unknown[]): Promise<void> {
    for (const entry of list) await entry.fn(...args)
  }

  const hooks: Hooks<T> = {
    hook(name, fn) {
      return add(name, { fn: binders.get(hooks)?.(fn) ?? fn, original: fn })
    },
    hookOnce(name, fn) {
      const run = binders.get(hooks)?.(fn) ?? fn
      const entry: Entry = {
        original: fn,
        fn: (...args) => {
          remove(name, entry)
          return run(...args)
        },
      }
      return add(name, entry)
    },
    callHook(name, ...args) {
      if (wrap) return wrap(String(name), () => serial(snapshot(name), args))
      const list = registry.get(name)
      return list ? serial(list, args) : Promise.resolve()
    },
    callHookParallel(name, ...args) {
      return wrapped(hooks, name, async () => {
        await Promise.all(snapshot(name).map(async (entry) => entry.fn(...args)))
      })
    },
    removeHook(name, fn) {
      const list = registry.get(name)
      if (!list) return
      const entry = list.find((e) => e.original === fn)
      if (entry) remove(name, entry)
    },
  }
  snapshots.set(hooks, (name) => snapshot(name as keyof T))
  if (wrap) wrappers.set(hooks, wrap)
  return hooks
}

/** A wrapped hook or an external implementation must be called through its own callHook. */
export function hookList(hooks: object, name: PropertyKey): readonly Entry[] | undefined {
  return wrappers.has(hooks) ? undefined : snapshots.get(hooks)?.(name)
}
