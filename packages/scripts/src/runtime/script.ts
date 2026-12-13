import { injectScript, type AppContext, type HeadInput } from "hamur/app"
import type {
  BundledScript,
  ScriptActions,
  ScriptInput,
  ScriptStatus,
  ScriptTrigger,
  UseScript,
  WarmupStrategy,
} from "../types.ts"
import { createProxy } from "./proxy.ts"
import { addWarmup } from "./warmup.ts"
import { createStatus, type StatusStore } from "./status.ts"
import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E6320 } from "hamur/diagnostics/scripts/HAMUR_E6320"
import { HAMUR_E6321 } from "hamur/diagnostics/scripts/HAMUR_E6321"
import { HAMUR_E6317 } from "hamur/diagnostics/scripts/HAMUR_E6317"
import { HAMUR_E6328 } from "hamur/diagnostics/scripts/HAMUR_E6328"

export interface ResolvedScript {
  key: string
  src: string
  attributes: Record<string, string | true>
}

const SAME_ORIGIN = "http://h.invalid"

const shown = (value: unknown): string => (typeof value === "string" ? JSON.stringify(value) : String(value))

const isThenable = (value: unknown): value is Promise<unknown> =>
  typeof (value as { then?: unknown } | null)?.then === "function"

const pinned = new Set<string>()
const explained = new Set<string>()

function warnPinned(src: string, given: string, copy: string): void {
  if (pinned.has(src)) return
  pinned.add(src)
  console.warn(
    `[scripts] ${src} has integrity ${JSON.stringify(given)}, not the bundled copy's ${JSON.stringify(copy)}; the given one is used, so the browser refuses a copy it does not match`,
  )
}

/** A `data-*` value that starts with a proxied entry's `from` (Plausible's `data-api`) gets its `to` instead. */
const rewritten = (value: string, pairs: BundledScript["rewrite"]): string => {
  const pair = pairs?.find(([from]) => value.startsWith(from))
  return pair ? `${pair[1]}${value.slice(pair[0].length)}` : value
}

/**
 * The key, `src` and tag attributes of an input; a cross-origin `src` gets `crossorigin="anonymous"` and `referrerpolicy="no-referrer"`
 * unless it sets them. A `src` that is a key of `bundled` loads the first-party copy with its `integrity`, and no `crossorigin` but the table's;
 * an `integrity` the input pins wins, as the build could not check it against the copy, and a different one is logged once per `src`.
 */
export function resolveScript(
  input: string | ScriptInput,
  bundled: Readonly<Record<string, BundledScript>> = {},
): ResolvedScript {
  const given: Partial<ScriptInput> = typeof input === "string" ? { src: input } : (input ?? {})
  const src = given.src
  if (typeof src !== "string" || src === "")
    throw new DiagnosticError(HAMUR_E6317, { subject: "src", shown: shown(src) })
  const invalid = () => new DiagnosticError(HAMUR_E6328, { subject: JSON.stringify(src) })
  if (!/^https?:\/\/./i.test(src) && !src.startsWith("/")) throw invalid()
  let origin: string
  try {
    origin = new URL(src, SAME_ORIGIN).origin
  } catch {
    throw invalid()
  }
  const copy = Object.hasOwn(bundled, src) ? bundled[src] : undefined
  // "/\\x.test/a.js" and "/\t/x.test/a.js" start with "/" yet resolve to another host, so the URL parser decides.
  const crossOrigin = copy === undefined && origin !== SAME_ORIGIN
  const attributes: Record<string, string | true> = { src: copy?.src ?? src }
  if (given.async !== false) attributes.async = true
  if (given.defer) attributes.defer = true
  if (given.type) attributes.type = given.type
  if (given.nomodule) attributes.nomodule = true
  const integrity = given.integrity || copy?.integrity
  if (copy && given.integrity && given.integrity !== copy.integrity) warnPinned(src, given.integrity, copy.integrity)
  if (integrity) attributes.integrity = integrity
  if (!copy && crossOrigin && integrity && given.crossorigin === false)
    throw new DiagnosticError(HAMUR_E6320, { src: JSON.stringify(src) })
  const crossorigin = copy ? copy.crossorigin : (given.crossorigin ?? (crossOrigin ? "anonymous" : false))
  if (crossorigin) attributes.crossorigin = crossorigin
  const referrerpolicy = given.referrerpolicy ?? (crossOrigin ? "no-referrer" : undefined)
  if (referrerpolicy) attributes.referrerpolicy = referrerpolicy
  for (const [name, value] of Object.entries(given)) {
    if (name.startsWith("data-") && name !== "data-hamur-script" && typeof value === "string")
      attributes[name] = rewritten(value, copy?.rewrite)
  }
  return { key: given.key ?? src, src: copy?.src ?? src, attributes }
}

/** In dev, a `crossorigin="anonymous"` script that failed to load logs once per `src`. */
function explainFailure(src: string, attributes: ResolvedScript["attributes"], dev: boolean): void {
  if (!dev || attributes.crossorigin !== "anonymous" || explained.has(src)) return
  explained.add(src)
  console.warn(`[scripts] ${src} failed to load; it may not send CORS headers; set crossorigin: false`)
}

/** `"client"` when absent; anything but the three names and a promise throws. */
export function checkTrigger(trigger: unknown): ScriptTrigger {
  if (trigger === undefined) return "client"
  if (trigger === "client" || trigger === "server" || trigger === "manual" || isThenable(trigger)) return trigger
  throw new DiagnosticError(HAMUR_E6321, { shown: shown(trigger) })
}

/** The `"server"` tag, written by `useServerHead` before the entry script; one per key, which the browser adopts by `data-hamur-script`. */
export function serverHead({ key, attributes }: ResolvedScript): HeadInput {
  const attrs: Record<string, string> = {}
  for (const [name, value] of Object.entries(attributes)) attrs[name] = value === true ? "" : value
  return {
    script: [
      { key: `hamur-script:${key}`, ...attrs, "data-hamur-script": key } as NonNullable<HeadInput["script"]>[number],
    ],
  }
}

export interface ScriptInstance<T = unknown> {
  readonly key: string
  readonly src: string
  readonly status: StatusStore
  /** The status the instance was made with, the same on the server and in the hydrating browser. */
  readonly initial: ScriptStatus
  readonly proxy: T
  value(): T | undefined
  error(): Error | undefined
  load(): Promise<T | undefined>
  remove(): boolean
  warmup(strategy: WarmupStrategy): void
  /** Browser only, once per trigger: what the trigger says, after the app mounted. */
  start(trigger: ScriptTrigger): void
  on(event: "load", callback: (value: T | undefined) => void): () => void
  on(event: "error", callback: (error: Error) => void): () => void
}

const mounted = new WeakSet<object>()

/** The app plugin marks the app when `app:mounted` ran, so a trigger met later (a client navigation) does not wait for it. */
export function markMounted(app: AppContext): void {
  mounted.add(app)
}

function whenMounted(app: AppContext, run: () => void): void {
  if (mounted.has(app) || !app.asyncData.hydrating) return run()
  app.hooks.hookOnce("app:mounted", () => {
    mounted.add(app)
    run()
  })
}

export function idle(run: () => void): void {
  const request = (
    globalThis as { requestIdleCallback?: (callback: () => void, options: { timeout: number }) => number }
  ).requestIdleCallback
  if (request) request(run, { timeout: 2000 })
  else setTimeout(run, 1)
}

type Settle<T> = { promise: Promise<T | undefined>; resolve(value: T | undefined): void; reject(error: Error): void }

function deferred<T>(): Settle<T> {
  let resolve!: (value: T | undefined) => void
  let reject!: (error: Error) => void
  const promise = new Promise<T | undefined>((done, fail) => {
    resolve = done
    reject = fail
  })
  promise.catch(() => {})
  return { promise, resolve, reject }
}

/** The status machine of one script; the tag is added by `injectScript`, so it carries the page's nonce and passes Trusted Types. */
export function createInstance<T>(
  app: AppContext,
  script: ResolvedScript,
  trigger: ScriptTrigger,
  use?: () => T | undefined,
  dev: boolean = Boolean(import.meta.dev || import.meta.hot),
): ScriptInstance<T> {
  const { key, src, attributes } = script
  const browser = typeof document !== "undefined"
  const initial: ScriptStatus = trigger === "server" ? "loading" : "awaitingLoad"
  const status = createStatus(initial)
  const listeners = { load: new Set<(value: T | undefined) => void>(), error: new Set<(error: Error) => void>() }
  const started = new Set<ScriptTrigger>()
  let element: HTMLScriptElement | undefined
  let pending: Settle<T> | undefined
  let value: T | undefined
  let failure: Error | undefined
  const queue = createProxy<T>({
    recording: () => browser && (status.get() === "awaitingLoad" || status.get() === "loading"),
    live: () => (status.get() === "loaded" ? value : undefined),
    warn: import.meta.dev || import.meta.hot ? (message) => console.warn(message) : undefined,
  })

  const loaded = () => {
    failure = undefined
    value = use?.()
    queue.replay(value)
    status.set("loaded")
    pending?.resolve(value)
    pending = undefined
    for (const callback of [...listeners.load]) callback(value)
  }

  const failed = (error: Error) => {
    explainFailure(src, attributes, dev)
    failure = error
    queue.drop()
    status.set("error")
    pending?.reject(error)
    pending = undefined
    for (const callback of [...listeners.error]) callback(error)
  }

  const watch = (tag: HTMLScriptElement) => {
    element = tag
    tag.addEventListener(
      "load",
      () => {
        if (element === tag && status.get() !== "loaded") loaded()
      },
      { once: true },
    )
    tag.addEventListener(
      "error",
      () => {
        if (element === tag) failed(new Error(`scripts: ${JSON.stringify(src)} failed to load`))
      },
      { once: true },
    )
  }

  const serverTag = () =>
    [...document.querySelectorAll<HTMLScriptElement>("script[data-hamur-script]")].find(
      (tag) => tag.getAttribute("data-hamur-script") === key,
    )

  /**
   * A `"server"` tag adopted by its Resource Timing entry. No entry: the fetch has not finished, so its `load` or
   * `error` event is still to come. An ended entry under 400 (or a value from `use()`): loaded. Any other entry: the fetch
   * finished without a load, so the script failed or was blocked; a later `load()` adds a fresh tag.
   */
  const adopt = (): boolean => {
    const tag = serverTag()
    if (!tag) return false
    watch(tag)
    const entry = performance.getEntriesByName(tag.src, "resource").at(-1) as
      (PerformanceResourceTiming & { responseStatus?: number }) | undefined
    if (use?.() !== undefined || (entry !== undefined && entry.responseEnd > 0 && (entry.responseStatus ?? 0) < 400))
      loaded()
    else if (entry !== undefined) failed(new Error(`scripts: ${JSON.stringify(src)} failed to load`))
    else status.set("loading")
    return true
  }

  const waiting = () => element === undefined && (status.get() === "awaitingLoad" || status.get() === "loading")

  const load = (): Promise<T | undefined> => {
    if (!browser) return Promise.resolve(undefined)
    if (status.get() === "loaded") return Promise.resolve(value)
    pending ??= deferred<T>()
    const promise = pending.promise
    if (element !== undefined && status.get() === "loading") return promise
    if (element === undefined && adopt()) return promise
    element?.remove()
    status.set("loading")
    watch(injectScript(attributes))
    return promise
  }

  const remove = (): boolean => {
    if (!browser) return false
    const tag = element ?? serverTag()
    element = undefined
    tag?.remove()
    queue.drop()
    status.set("removed")
    pending?.reject(new Error(`scripts: ${JSON.stringify(src)} was removed before it loaded`))
    pending = undefined
    return tag !== undefined
  }

  const start = (when: ScriptTrigger) => {
    if (!browser || started.has(when)) return
    started.add(when)
    if (when === "manual") return
    if (typeof when !== "string") {
      when.then(
        () => {
          if (waiting()) void load()
        },
        () => {},
      )
      return
    }
    whenMounted(app, () => {
      if (when === "server" && (element !== undefined || adopt())) return
      idle(() => {
        if (waiting()) void load()
      })
    })
  }

  const warmed = new Set<WarmupStrategy>()
  const warmup = (strategy: WarmupStrategy) => {
    if (!browser || warmed.has(strategy)) return
    warmed.add(strategy)
    addWarmup(script, strategy)
  }

  function on(event: "load", callback: (value: T | undefined) => void): () => void
  function on(event: "error", callback: (error: Error) => void): () => void
  function on(event: "load" | "error", callback: (argument: never) => void): () => void {
    const set = listeners[event] as unknown as Set<(argument: never) => void>
    set.add(callback)
    return () => {
      set.delete(callback)
    }
  }

  return {
    key,
    src,
    status,
    initial,
    proxy: queue.proxy,
    value: () => value,
    error: () => failure,
    load,
    remove,
    warmup,
    start,
    on,
  }
}

export interface Caller<T> extends ScriptActions<T> {
  readonly proxy: T
  /** `Script`'s `onLoad`: the load events this caller sees, not a load before it. */
  onLoad(callback: (value: T | undefined) => void): () => void
}

/** One caller's view of an instance; `dispose()` drops what this caller registered and leaves the script. */
export function createCaller<T>(instance: ScriptInstance<T>): Caller<T> {
  const owned = new Set<() => void>()
  const own = (remove: () => void) => {
    owned.add(remove)
    return () => {
      owned.delete(remove)
      remove()
    }
  }
  return {
    proxy: instance.proxy,
    load: instance.load,
    remove: instance.remove,
    warmup: instance.warmup,
    reload() {
      if (instance.status.get() === "loading") return instance.load()
      instance.remove()
      return instance.load()
    },
    onLoad: (callback) => own(instance.on("load", callback)),
    onLoaded(callback) {
      const off = own(instance.on("load", callback))
      if (instance.status.get() === "loaded") callback(instance.value())
      return off
    },
    onError(callback) {
      const off = own(instance.on("error", callback))
      const error = instance.error()
      if (instance.status.get() === "error" && error) callback(error)
      return off
    },
    dispose() {
      for (const remove of [...owned]) remove()
      owned.clear()
    },
  }
}

/** `Script`'s callbacks on a caller: `onLoad` on a load it sees, `onReady` at once when loaded and on each load, `onError` on a failure. */
export function bindCallbacks<T>(
  caller: Caller<T>,
  {
    onLoad,
    onReady,
    onError,
  }: {
    onLoad?: (value: T | undefined) => void
    onReady?: (value: T | undefined) => void
    onError?: (error: Error) => void
  },
): () => void {
  const offs = [
    onLoad && caller.onLoad(onLoad),
    onReady && caller.onLoaded(onReady),
    onError && caller.onError(onError),
  ]
  return () => {
    for (const off of offs) off?.()
  }
}

/** `useScript`'s result from a caller and the library's form of its status. */
export function handleOf<T, S>(caller: Caller<T>, status: S): UseScript<T, S> {
  return {
    status,
    proxy: caller.proxy,
    load: caller.load,
    remove: caller.remove,
    reload: caller.reload,
    warmup: caller.warmup,
    onLoaded: caller.onLoaded,
    onError: caller.onError,
    dispose: caller.dispose,
  }
}
