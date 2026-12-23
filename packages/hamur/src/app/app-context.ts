import { createHooks } from "../hooks/index.ts"
import type { AppContext, ClientRuntimeConfig, CreateAppContextOptions, RuntimeApp } from "./app.ts"
import type { AsyncData } from "./async-data.ts"
import type { AppHooks } from "./hooks.ts"
import { trackMounted } from "./ready.ts"
import { timed } from "./timing.ts"

const DEFAULT_RUNTIME_APP: RuntimeApp = { baseURL: "/", buildAssetsDir: "/_hamur/" }
const clientConfigs = new WeakMap<AppContext, ClientRuntimeConfig>()

/** `/docs`, `docs/` and `/docs/` all become `/docs/`. */
export function normalizeRuntimeApp(value: Partial<RuntimeApp> = {}): RuntimeApp {
  const slashed = (path: string) => `/${path.replace(/^\/+|\/+$/g, "")}/`.replace(/^\/\/$/, "/")
  return {
    baseURL: slashed(value.baseURL ?? DEFAULT_RUNTIME_APP.baseURL),
    buildAssetsDir: slashed(value.buildAssetsDir ?? DEFAULT_RUNTIME_APP.buildAssetsDir),
  }
}

/** The client runtime config of an app context, built once so every call in one request or page load returns the same object. */
export function runtimeConfigOf(app: AppContext): ClientRuntimeConfig {
  let config = clientConfigs.get(app)
  if (!config) {
    config = {
      public: app.config.public as ClientRuntimeConfig["public"],
      app: app.config.runtimeApp ?? DEFAULT_RUNTIME_APP,
    }
    clientConfigs.set(app, config)
  }
  return config
}

const hookTiming = (name: string, run: () => Promise<void>): Promise<void> => timed("hook", name, run)

/** The parts of an app context that hold no component data and no head. */
export function createAppBase({
  state,
  config,
  cookies,
  fetch,
  event,
  modulePayload = {},
}: Omit<CreateAppContextOptions, "asyncData" | "head">): AppContext {
  const app = {
    state,
    hooks: createHooks<AppHooks>({ wrap: hookTiming }),
    config,
    modulePayload,
    ...(cookies ? { cookies } : {}),
    ...(fetch ? { fetch } : {}),
    ...(event ? { event } : {}),
  } as AppContext
  trackMounted(app)
  return app
}

export function withRuntimeConfig(asyncData: AsyncData, app: AppContext): AsyncData {
  asyncData.runtimeConfig = () => runtimeConfigOf(app)
  return asyncData
}

/** Makes `app[name]` with `make` the first time it is read, so every reader of the page has the same one. */
export function lazyPart<K extends "head" | "asyncData">(app: AppContext, name: K, make: () => AppContext[K]): void {
  const settle = (value: AppContext[K]) =>
    Object.defineProperty(app, name, { value, enumerable: true, writable: true, configurable: true })
  Object.defineProperty(app, name, {
    enumerable: true,
    configurable: true,
    get() {
      const value = make()
      settle(value)
      return value
    },
    set: settle,
  })
}
