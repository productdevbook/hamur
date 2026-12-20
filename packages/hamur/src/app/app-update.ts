import type { AppContext } from "./app.ts"
import { logClient } from "./client-log.ts"
import { deploymentHeaders, getBuildId } from "./data.ts"

/** The header Hamur's own requests that run code by id send, and every answer of those endpoints carries. */
export const BUILD_HEADER = "x-hamur-build"
/** The version file below `app.baseURL`. */
export const VERSION_FILE_PATH = "_version.json"
/** The visibility check runs when the last check is at least this old. */
export const VISIBLE_CHECK_AGE = 60_000

/** What `useAppUpdate()` reads; `buildId` and `time` are those of the last update found. */
export interface AppUpdateState {
  readonly available: boolean
  readonly buildId: string | undefined
  readonly time: number | undefined
}

/** What `useAppUpdate()` calls. */
export interface AppUpdateActions {
  /** Fetches the version file and resolves `available`; never rejects. */
  check(): Promise<boolean>
}

export interface AppUpdateStartOptions {
  /** The build id of the tab (`payload.buildId`). */
  buildId: string
  baseURL: string
  pollInterval: number | false
  reloadOnNavigate: boolean
}

export interface AppUpdateStore extends AppUpdateActions {
  get(): AppUpdateState
  subscribe(listener: () => void): () => void
  /** Starts the checks once; a production client calls it before the page mounts. */
  start(options: AppUpdateStartOptions, environment?: AppUpdateEnvironment): void
  /** Whether the navigator's next navigation is a full load (`available` with `app.update.reloadOnNavigate`). */
  reloads(): boolean
}

export interface AppUpdateEnvironment {
  fetch(url: string, init: RequestInit): Promise<Response>
  now(): number
  setInterval(run: () => void, ms: number): unknown
  document: { readonly visibilityState: string; addEventListener(type: "visibilitychange", listener: () => void): void }
}

export const APP_UPDATE_OFF: AppUpdateState = Object.freeze({ available: false, buildId: undefined, time: undefined })

const browserEnvironment = (): AppUpdateEnvironment => ({
  fetch: (url, init) => globalThis.fetch(url, init),
  now: () => Date.now(),
  setInterval: (run, ms) => globalThis.setInterval(run, ms),
  document,
})

const INERT: AppUpdateStore = {
  get: () => APP_UPDATE_OFF,
  subscribe: () => () => undefined,
  check: () => Promise.resolve(false),
  start: () => undefined,
  reloads: () => false,
}

const stores = new WeakMap<object, AppUpdateStore>()
let hint: ((buildId: string) => void) | undefined

/** A build id an answer of the server names; one that is not the tab's starts a check, once per value. */
export function noteBuild(buildId: string): void {
  hint?.(buildId)
}

/** The build id an answer of `_hamur/fn/`, `_hamur/islands/` or `_hamur/components/` carries; one that is not the tab's starts a check. */
export function noteBuildHeader(response: Response): void {
  const value = response.headers.get(BUILD_HEADER)
  if (value !== null) noteBuild(value)
}

/** The `x-hamur-build` header of a production client's own request, and `x-deployment-id` with skew protection; none in `hamur dev`. */
export function buildHeaders(): Record<string, string> {
  const buildId = getBuildId()
  return { ...(buildId === undefined ? {} : { [BUILD_HEADER]: buildId }), ...deploymentHeaders() }
}

/** Whether the app knows an update and `app.update.reloadOnNavigate` asks for a full load of the next navigation's target. */
export function reloadsOnNavigate(app: AppContext): boolean {
  return stores.get(app)?.reloads() ?? false
}

/**
 * The app update store of `app`. One per app: the first call makes it, later calls return it. On the server
 * (`app.event` is set) and until `start` it is inert: `available` is `false` and `check()` resolves `false`.
 */
export function createAppUpdate(app: AppContext): AppUpdateStore {
  const existing = stores.get(app)
  if (existing) return existing
  if (app.event !== undefined) return INERT
  const listeners = new Set<() => void>()
  let state: AppUpdateState = APP_UPDATE_OFF
  let options: AppUpdateStartOptions | undefined
  let env: AppUpdateEnvironment | undefined
  let lastCheck = 0
  let checking: Promise<boolean> | undefined
  const hinted = new Set<string>()
  const reported = new Set<string>()

  const run = async (): Promise<boolean> => {
    if (!options || !env) return state.available
    lastCheck = env.now()
    let found: { buildId: string; time: number } | undefined
    try {
      const response = await env.fetch(`${options.baseURL.replace(/\/*$/, "/")}${VERSION_FILE_PATH}`, {
        cache: "no-cache",
      })
      if (response.status === 200) {
        const body = (await response.json()) as { buildId?: unknown; time?: unknown } | null
        if (typeof body?.buildId === "string" && body.buildId !== options.buildId)
          found = { buildId: body.buildId, time: typeof body.time === "number" ? body.time : env.now() }
      }
    } catch {
      return state.available
    }
    if (!found || reported.has(found.buildId)) return state.available
    reported.add(found.buildId)
    state = { available: true, buildId: found.buildId, time: found.time }
    for (const listener of [...listeners]) listener()
    await app.hooks.callHook("app:update", found).catch((error) => logClient("error", error))
    return true
  }

  const store: AppUpdateStore = {
    get: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    check() {
      checking ??= run().finally(() => void (checking = undefined))
      return checking
    },
    reloads: () => state.available && options?.reloadOnNavigate === true,
    start(given, environment = browserEnvironment()) {
      if (options) return
      options = given
      env = environment
      lastCheck = env.now()
      hint = (buildId) => {
        if (buildId === options!.buildId || hinted.has(buildId)) return
        hinted.add(buildId)
        void store.check()
      }
      if (given.pollInterval === false) return
      env.setInterval(() => {
        if (env!.document.visibilityState === "visible") void store.check()
      }, given.pollInterval)
      env.document.addEventListener("visibilitychange", () => {
        if (env!.document.visibilityState === "visible" && env!.now() - lastCheck >= VISIBLE_CHECK_AGE)
          void store.check()
      })
    },
  }
  stores.set(app, store)
  return store
}
