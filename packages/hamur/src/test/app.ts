import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import { createFetch } from "../server/fetch.ts"
import type { $Fetch, HamurFetchRoutes } from "../shared/fetch.ts"
import { stripBase } from "../shared/url.ts"

export type TestServer = "in-process" | "bun" | "node" | "dev"

/** The app `setup` built and serves for one test file. */
export interface TestApp {
  readonly rootDir: string
  readonly outputDir: string
  readonly server: TestServer
  url(path?: string): string
  fetch(path: string, init?: RequestInit): Promise<Response>
  $fetch: $Fetch<HamurFetchRoutes>
  html(path: string, init?: RequestInit): Promise<string>
  json<T = unknown>(path: string, init?: RequestInit): Promise<T>
  getServerLogs(): string
  close(): Promise<void>
}

/** What a started test app serves through: the handler in process, the origin when a port is open, a child's output. */
export interface Served {
  outputDir: string
  handler?: (request: Request) => Promise<Response>
  origin?: string
  /** The `app.baseURL` the build used; every helper joins it before a path that does not start with it. */
  baseURL: string
  logs?: () => string
  /** The mount names of the app's `storage` config, when the build ran in this process. */
  mounts?: string[]
  /** `app.rootId`, when the config was read in this process; a test page reads its text from that element. */
  rootId?: string
}

const ABSOLUTE = /^[a-z][a-z\d+.-]*:/i
const LOCAL_ORIGIN = "http://localhost"

function readyOf(served: () => Served | undefined, name: string): Served {
  const found = served()
  if (!found)
    throw new DiagnosticError(
      "HAMUR_E1327",
      diagnostic("HAMUR_E1327", {
        function: name,
        problem: "ran before setup finished; call it inside a test or a hook",
      }),
    )
  return found
}

/** `path` below `baseURL`, unless it is already there or is not a path from the root. */
export function underBase(baseURL: string, path: string): string {
  if (!path.startsWith("/") || path.startsWith("//")) return path
  const pathname = path.split(/[?#]/, 1)[0]!
  return stripBase(pathname, baseURL) === undefined ? `${baseURL.replace(/\/+$/, "")}${path}` : path
}

function appFetch(served: () => Served | undefined): $Fetch<HamurFetchRoutes> {
  const client = createFetch({
    local: () => readyOf(served, "$fetch").handler,
    baseURL: () => {
      const found = readyOf(served, "$fetch")
      return found.handler ? undefined : found.origin
    },
  })
  return client.create({
    onRequest(ctx) {
      const { baseURL } = readyOf(served, "$fetch")
      if (ctx.options.baseURL === undefined) ctx.request = underBase(baseURL, ctx.request)
    },
  })
}

export function createTestApp(
  rootDir: string,
  server: TestServer,
  served: () => Served | undefined,
  close: () => Promise<void>,
): TestApp {
  const send = (name: string, path: string, init?: RequestInit): Promise<Response> => {
    const found = readyOf(served, name)
    if (ABSOLUTE.test(path)) return globalThis.fetch(path, init)
    const target = underBase(found.baseURL, path)
    if (found.handler) return found.handler(new Request(new URL(target, LOCAL_ORIGIN), init))
    return globalThis.fetch(new URL(target, found.origin), init)
  }
  return {
    rootDir,
    get outputDir() {
      return readyOf(served, "outputDir").outputDir
    },
    server,
    url(path = "/") {
      const { origin, baseURL } = readyOf(served, "url")
      if (origin === undefined)
        throw new DiagnosticError(
          "HAMUR_E1329",
          diagnostic("HAMUR_E1329", {
            function: "url()",
            problem: 'needs a port; call setup({ browser: true }) or use server "bun" or "node"',
          }),
        )
      return new URL(underBase(baseURL, path), origin).href
    },
    fetch: (path, init) => send("fetch", path, init),
    $fetch: appFetch(served),
    async html(path, init) {
      const headers = new Headers(init?.headers)
      if (!headers.has("accept")) headers.set("accept", "text/html")
      return (await send("html", path, { ...init, headers })).text()
    },
    async json<T = unknown>(path: string, init?: RequestInit) {
      return (await (await send("json", path, init)).json()) as T
    },
    getServerLogs() {
      const { logs } = readyOf(served, "getServerLogs")
      if (!logs)
        throw new DiagnosticError(
          "HAMUR_E1329",
          diagnostic("HAMUR_E1329", {
            function: "getServerLogs()",
            problem: 'reads a server process; with server "in-process" the server logs to this process',
          }),
        )
      return logs()
    },
    close,
  }
}

let active: { app: TestApp; served: () => Served | undefined } | undefined

export function setActiveApp(app: TestApp | undefined, served?: () => Served | undefined): void {
  active = app && served ? { app, served } : undefined
}

export function activeApp(): TestApp | undefined {
  return active?.app
}

/** What the active test app serves through, once its `beforeAll` finished. */
export function activeServed(): Served | undefined {
  return active?.served()
}

export function activeMounts(): string[] | undefined {
  return active?.served()?.mounts
}

/** Forgets `app` unless another file's app took its place. */
export function clearActiveApp(app: TestApp): void {
  if (active?.app === app) active = undefined
}

function contextOf(name: string): NonNullable<typeof active> {
  if (!active)
    throw new DiagnosticError(
      "HAMUR_E1327",
      diagnostic("HAMUR_E1327", {
        function: `${name}()`,
        problem: "found no test app; call setup() at the top of this file",
      }),
    )
  return active
}

export function useTestContext(): TestApp {
  return contextOf("useTestContext").app
}

export const $fetch: $Fetch<HamurFetchRoutes> = appFetch(() => contextOf("$fetch").served())

export function fetch(path: string, init?: RequestInit): Promise<Response> {
  return contextOf("fetch").app.fetch(path, init)
}

export function url(path?: string): string {
  return contextOf("url").app.url(path)
}

export function html(path: string, init?: RequestInit): Promise<string> {
  return contextOf("html").app.html(path, init)
}

export function json<T = unknown>(path: string, init?: RequestInit): Promise<T> {
  return contextOf("json").app.json<T>(path, init)
}

export function getServerLogs(): string {
  return contextOf("getServerLogs").app.getServerLogs()
}
