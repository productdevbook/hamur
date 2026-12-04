import { reloadApp } from "hamur/app"

/** What `usePwa()` reads. */
export interface PwaState {
  readonly needRefresh: boolean
  readonly offlineReady: boolean
  readonly installable: boolean
}

export type PwaInstallOutcome = "accepted" | "dismissed" | "unavailable"

/** What `usePwa()` calls. */
export interface PwaActions {
  update(): Promise<void>
  install(): Promise<PwaInstallOutcome>
}

export interface PwaStartOptions {
  registerType: "prompt" | "autoUpdate"
}

export interface PwaStore extends PwaActions {
  get(): PwaState
  subscribe(listener: () => void): () => void
  /** Starts listening once; the client app plugin calls it before the page mounts. */
  start(options: PwaStartOptions): void
  /** Asks the registration to look for a new `sw.js` (the app update found a new build); a failure is ignored. */
  refresh(): Promise<void>
}

export interface PwaEnvironment {
  window: { addEventListener(type: string, listener: (event: Event) => void): void }
  serviceWorker: ServiceWorkerContainer | undefined
  reload(): void
}

interface InstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

export const PWA_OFF: PwaState = Object.freeze({ needRefresh: false, offlineReady: false, installable: false })

const SKIP_WAITING = { type: "SKIP_WAITING" }

export function createPwaStore(env: PwaEnvironment): PwaStore {
  let state: PwaState = PWA_OFF
  let started = false
  let registerType: PwaStartOptions["registerType"] = "prompt"
  let prompt: InstallPromptEvent | undefined
  let registration: ServiceWorkerRegistration | undefined
  let skipped: ServiceWorker | undefined
  let updating: Promise<void> | undefined
  const listeners = new Set<() => void>()

  const set = (patch: Partial<PwaState>): void => {
    const next = { ...state, ...patch }
    if (
      next.needRefresh === state.needRefresh &&
      next.offlineReady === state.offlineReady &&
      next.installable === state.installable
    )
      return
    state = next
    for (const listener of [...listeners]) listener()
  }

  const settle = (): void => {
    const offlineReady = env.serviceWorker?.controller != null
    const waiting = registration?.waiting ?? undefined
    if (!waiting || !offlineReady) return set({ needRefresh: false, offlineReady })
    if (registerType === "autoUpdate") {
      if (skipped !== waiting) {
        skipped = waiting
        waiting.postMessage(SKIP_WAITING)
      }
      return set({ needRefresh: false, offlineReady })
    }
    set({ needRefresh: true, offlineReady })
  }

  const follow = (worker: ServiceWorker | null): void => {
    worker?.addEventListener("statechange", () => {
      if (worker.state === "installed") settle()
    })
  }

  const track = (found: ServiceWorkerRegistration): void => {
    registration = found
    follow(found.installing)
    found.addEventListener("updatefound", () => follow(found.installing))
    settle()
  }

  return {
    get: () => state,
    subscribe(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    start(options) {
      if (started) return
      started = true
      registerType = options.registerType
      env.window.addEventListener("beforeinstallprompt", (event) => {
        event.preventDefault()
        prompt = event as InstallPromptEvent
        set({ installable: true })
      })
      env.window.addEventListener("appinstalled", () => {
        prompt = undefined
        set({ installable: false })
      })
      const container = env.serviceWorker
      if (!container) return
      container.addEventListener("controllerchange", settle)
      container.ready.then(track).catch(() => undefined)
    },
    async refresh() {
      try {
        await registration?.update()
      } catch {
        return
      }
    },
    update() {
      const waiting = registration?.waiting
      const container = env.serviceWorker
      if (!waiting || !container) return Promise.resolve()
      updating ??= new Promise<void>((resolve) => {
        container.addEventListener(
          "controllerchange",
          () => {
            env.reload()
            resolve()
          },
          { once: true },
        )
        waiting.postMessage(SKIP_WAITING)
      })
      return updating
    },
    async install() {
      const event = prompt
      if (!event) return "unavailable"
      prompt = undefined
      set({ installable: false })
      await event.prompt()
      return (await event.userChoice).outcome
    },
  }
}

const INERT: PwaStore = {
  get: () => PWA_OFF,
  subscribe: () => () => undefined,
  start: () => undefined,
  refresh: () => Promise.resolve(),
  update: () => Promise.resolve(),
  install: () => Promise.resolve("unavailable"),
}

let shared: PwaStore | undefined

/** The page's store: one per document; on the server an inert one that reads all `false`. */
export function pwaStore(): PwaStore {
  if (typeof window === "undefined") return INERT
  shared ??= createPwaStore({
    window,
    serviceWorker: "serviceWorker" in navigator ? navigator.serviceWorker : undefined,
    reload: () => void reloadApp({ force: true }),
  })
  return shared
}
