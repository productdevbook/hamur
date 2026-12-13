import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import type { DevAnalyzeReport } from "../dev/analyze.ts"
import type { DevProcessInfo } from "../dev/processes.ts"
import { treemapSVG } from "../build/analyze.ts"
import { UNSAFE_KEYS, unsafeKey } from "../dev/protocol.ts"
import { DEV_EVENT_NAME, devEventJson, RESERVED_DEV_PREFIXES } from "../shared/dev-channel.ts"
import { pluginName } from "../scan/plugins.ts"
import { assertNotAfterRead, kitState, withHamur, useHamur } from "./context.ts"

/** SVG markup `<svg …>…</svg>`, or 1–2 characters shown as text. */
export type DevtoolsIcon = string

export type DevtoolsView = { type: "iframe"; src: string } | { type: "module"; entry: string }

export interface DevtoolsTabRecord {
  readonly name: string
  readonly title: string
  readonly icon: DevtoolsIcon
  readonly view: Readonly<DevtoolsView>
  readonly module: string
}

export interface DevtoolsAppRecord {
  readonly name: string
  readonly title: string
  readonly icon: DevtoolsIcon
  readonly entry: string
  readonly module: string
}

export interface DevtoolsRpcRecord {
  call(args: unknown): Promise<unknown>
  readonly module: string
}

/** What the kit state keeps; only this file and `useDevtoolsRegistry` touch it. */
export interface DevtoolsRecords {
  tabs: DevtoolsTabRecord[]
  apps: DevtoolsAppRecord[]
  rpc: Map<string, DevtoolsRpcRecord>
}

/** What `@hamur/devtools` reads of the kit calls; each read of `tabs` and `apps` is a frozen copy in registration order, `entry` paths resolved. */
export interface DevtoolsRegistry {
  readonly tabs: readonly DevtoolsTabRecord[]
  readonly apps: readonly DevtoolsAppRecord[]
  readonly rpc: { get(name: string): DevtoolsRpcRecord | undefined }
  /** The `startDevProcess` processes once `hamur dev` started them; `restart` and `kill` resolve `false` for a name no call registered. */
  readonly processes: {
    list(): DevProcessInfo[]
    restart(name: string): Promise<boolean>
    kill(name: string): Promise<boolean>
  }
}

export type { DevProcessInfo } from "../dev/processes.ts"

const NAME = /^[a-z][a-z0-9-]*$/
const SVG = /^\s*<svg[\s>][\s\S]*<\/svg>\s*$/i
const CONFIG = "hamur.config.ts"

function checkCommon(
  fn: string,
  { name, title, icon }: { name: unknown; title: unknown; icon: unknown },
  taken: Array<{ name: string; module: string }>,
): void {
  if (typeof name !== "string" || !NAME.test(name))
    throw new DiagnosticError(
      "HAMUR_E1272",
      diagnostic("HAMUR_E1272", { fn, name: JSON.stringify(name), rule: `must match ${NAME}` }),
    )
  const other = taken.find((entry) => entry.name === name)
  if (other)
    throw new DiagnosticError(
      "HAMUR_E1274",
      diagnostic("HAMUR_E1274", { fn, subject: `name ${JSON.stringify(name)}`, by: other.module }),
    )
  if (typeof title !== "string" || title === "")
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", { fn, subject: JSON.stringify(name), problem: "needs a title" }),
    )
  const length = typeof icon === "string" ? [...icon].length : 0
  if (typeof icon !== "string" || !(SVG.test(icon) || (length >= 1 && length <= 2)))
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn,
        subject: `icon of ${JSON.stringify(name)}`,
        problem: "must be SVG markup or at most 2 characters",
      }),
    )
}

function resolveEntry(fn: string, name: string, entry: unknown, rootDir: string): string {
  let reason = "it is not a non-empty string"
  if (typeof entry === "string" && entry !== "") {
    try {
      return Bun.resolveSync(entry, rootDir)
    } catch (error) {
      reason = error instanceof Error ? error.message : String(error)
    }
  }
  throw new DiagnosticError(
    "HAMUR_E1277",
    diagnostic("HAMUR_E1277", {
      fn,
      subject: `entry ${JSON.stringify(entry)} of ${JSON.stringify(name)}`,
      dir: rootDir,
      reason,
    }),
  )
}

/** A tab of the devtools panel; recorded in `hamur dev`, read only by `@hamur/devtools`. */
export function addDevtoolsTab(tab: { name: string; title: string; icon: DevtoolsIcon; view: DevtoolsView }): void {
  assertNotAfterRead("addDevtoolsTab")
  const hamur = useHamur()
  const registry = kitState(hamur).devtools
  checkCommon("addDevtoolsTab", tab, registry.tabs)
  const { name, view } = tab
  const badView = () =>
    new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "addDevtoolsTab",
        subject: `view of tab ${JSON.stringify(name)}`,
        problem: 'must be { type: "iframe", src } or { type: "module", entry }',
      }),
    )
  let resolved: DevtoolsView
  if (view?.type === "iframe") {
    const { src } = view
    if (typeof src !== "string" || !(/^https?:\/\//.test(src) || src.startsWith(hamur.options.app.baseURL)))
      throw badView()
    resolved = { type: "iframe", src }
  } else if (view?.type === "module") {
    resolved = { type: "module", entry: resolveEntry("addDevtoolsTab", name, view.entry, hamur.options.rootDir) }
  } else throw badView()
  if (!hamur.options.dev) return
  registry.tabs.push(
    Object.freeze({
      name,
      title: tab.title,
      icon: tab.icon,
      view: Object.freeze(resolved),
      module: kitState(hamur).currentModule ?? CONFIG,
    }),
  )
}

/** A devtools app, a toolbar button whose `entry` draws on the page; recorded in `hamur dev`, read only by `@hamur/devtools`. */
export function addDevtoolsApp(app: { name: string; title: string; icon: DevtoolsIcon; entry: string }): void {
  assertNotAfterRead("addDevtoolsApp")
  const hamur = useHamur()
  const registry = kitState(hamur).devtools
  checkCommon("addDevtoolsApp", app, registry.apps)
  const entry = resolveEntry("addDevtoolsApp", app.name, app.entry, hamur.options.rootDir)
  if (!hamur.options.dev) return
  registry.apps.push(
    Object.freeze({
      name: app.name,
      title: app.title,
      icon: app.icon,
      entry,
      module: kitState(hamur).currentModule ?? CONFIG,
    }),
  )
}

/** A function `<module>:<function>` that a devtools view calls with `ctx.rpc`; it runs in the dev runner with JSON args and result. */
export function extendDevtoolsRpc<A = unknown, R = unknown>(name: string, fn: (args: A) => R | Promise<R>): void {
  assertNotAfterRead("extendDevtoolsRpc")
  const hamur = useHamur()
  const registry = kitState(hamur).devtools
  if (typeof name === "string" && RESERVED_DEV_PREFIXES.some((prefix) => name.startsWith(prefix)))
    throw new DiagnosticError(
      "HAMUR_E1273",
      diagnostic("HAMUR_E1273", { fn: "extendDevtoolsRpc", name: JSON.stringify(name), owner: "Hamur's dev prefixes" }),
    )
  if (typeof name !== "string" || !DEV_EVENT_NAME.test(name))
    throw new DiagnosticError(
      "HAMUR_E1272",
      diagnostic("HAMUR_E1272", {
        fn: "extendDevtoolsRpc",
        name: JSON.stringify(name),
        rule: 'must be named "<module>:<function>"',
      }),
    )
  const other = registry.rpc.get(name)
  if (other)
    throw new DiagnosticError(
      "HAMUR_E1274",
      diagnostic("HAMUR_E1274", { fn: "extendDevtoolsRpc", subject: `name ${JSON.stringify(name)}`, by: other.module }),
    )
  if (typeof fn !== "function")
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "extendDevtoolsRpc",
        subject: JSON.stringify(name),
        problem: "needs a function",
      }),
    )
  if (!hamur.options.dev) return
  registry.rpc.set(
    name,
    Object.freeze({
      call: (args: unknown) => withHamur(hamur, () => fn(args as A)),
      module: kitState(hamur).currentModule ?? CONFIG,
    }),
  )
}

/** What the devtools kit calls recorded, for `@hamur/devtools`; empty outside `hamur dev`. Each read sees the calls made so far. */
export function useDevtoolsRegistry(): DevtoolsRegistry {
  const state = kitState(useHamur())
  const records = state.devtools
  return Object.freeze({
    get tabs() {
      return Object.freeze([...records.tabs])
    },
    get apps() {
      return Object.freeze([...records.apps])
    },
    rpc: Object.freeze({ get: (name: string) => records.rpc.get(name) }),
    processes: Object.freeze({
      list: () => state.devProcessRunner?.list() ?? [],
      restart: (name: string) => state.devProcessRunner?.restart(name) ?? Promise.resolve(false),
      kill: (name: string) => state.devProcessRunner?.kill(name) ?? Promise.resolve(false),
    }),
  })
}

export type { DevRouteMatch, DevRouteTable } from "../dev/routes.ts"

/** The table `<baseURL>_hamur/routes` answers, read from the build's routes, route rules and i18n copies. Needs an active context. */
export async function useDevRouteTable(): Promise<import("../dev/routes.ts").DevRouteTable> {
  return (await import("../dev/routes.ts")).devRouteTable(useHamur())
}

/** `path` run through the router's own matcher; `undefined` when no page matches. Needs an active context. */
export async function matchDevRoute(path: string): Promise<import("../dev/routes.ts").DevRouteMatch | undefined> {
  return (await import("../dev/routes.ts")).matchDevRoute(useHamur(), path)
}

/** The runtime config, public and private, of the SSR process that serves in `hamur dev`. */
export interface DevServerConfig {
  runtimeConfig: { public: Record<string, unknown>; [key: string]: unknown }
}

/** What the SSR process that serves resolved; `undefined` outside `hamur dev` or while no server process serves. */
export function useDevServerConfig(): Promise<DevServerConfig | undefined> {
  const bridge = kitState(useHamur()).devServerConfig
  return bridge ? bridge.read() : Promise.resolve(undefined)
}

export type { DevServerRoutes } from "../dev/protocol.ts"

/** The server middleware names and each handler's `schema.body` JSON Schema, keyed `<METHOD> <path>`, as the SSR process that serves in `hamur dev` reads them from its handlers; `undefined` outside `hamur dev` or while no server process serves. */
export function useDevServerRoutes(): Promise<import("../dev/protocol.ts").DevServerRoutes | undefined> {
  const bridge = kitState(useHamur()).devServerRoutes
  return bridge ? bridge.read() : Promise.resolve(undefined)
}

export type { DevAnalyzeReport, DevAnalyzeRoute } from "../dev/analyze.ts"

/** Runs a production client build with a metafile in a temp directory, apart from `.output/` and the dev build, and answers its chunks and each route's first-load JS; `undefined` outside `hamur dev`. Needs an active context. */
export function runDevAnalyze(): Promise<DevAnalyzeReport | undefined> {
  const bridge = kitState(useHamur()).devAnalyze
  return bridge ? bridge.run() : Promise.resolve(undefined)
}

/** The inline SVG treemap of `hamur build --analyze=html` (chunk, package, module by raw size) for the client target of a report; its colors read the custom properties `--c`, `--p` and `--m` (lightness of each level). */
export function renderAnalyzeTreemap(client: DevAnalyzeReport["client"]): string {
  return treemapSVG(client)
}

/** One hook with its calls and the milliseconds they took together; app hooks are counted in the page, not here. */
export interface DevHook {
  hook: string
  kind: "build" | "server"
  calls: number
  totalMs: number
}

/** Every build hook the runner called and every server hook the serving SSR process called in `hamur dev`, most time first; empty outside `hamur dev`. Needs an active context. */
export async function useDevHooks(): Promise<DevHook[]> {
  const state = kitState(useHamur())
  const server = (await state.devServerHooks?.read()) ?? []
  const rows = [
    ...(state.hookStats?.snapshot() ?? []).map((count): DevHook => ({ ...count, kind: "build" })),
    ...server.map((count): DevHook => ({ ...count, kind: "server" })),
  ]
  return rows.sort((a, b) => b.totalMs - a.totalMs || a.hook.localeCompare(b.hook))
}

/** A module `installModules` ran: `entry` as `modules` wrote it, `file` the path it resolves to (neither for an inline module), `options` as its `setup` received them. */
export interface InstalledModule {
  readonly name: string
  readonly entry?: string
  readonly file?: string
  readonly configKey?: string
  readonly version?: string
  readonly options: Readonly<Record<string, unknown>>
  /** Milliseconds from the module's `defaults` to the end of its `setup`, `onInstall` and `onUpgrade` included. */
  readonly duration: number
}

/** The modules that ran, in `modules` order, one per `meta.name`. Needs an active context. */
export function useInstalledModules(): InstalledModule[] {
  return kitState(useHamur()).modules.map((module) => ({ ...module }))
}

/** An app plugin as `hamur.plugins` lists it. `name` is what its `hamur:plugin:<name>` measure and `app.hooks` errors call it; `order` is its position in that list, which is the order the plugins of each side run in. */
export interface AppPluginInfo {
  readonly name: string
  readonly file: string
  readonly mode: "client" | "server" | "all"
  readonly order: number
}

/** The app plugins in the order they run, `hamur.plugins` after the modules' `addAppPlugin` calls. Needs an active context. */
export function useAppPlugins(): AppPluginInfo[] {
  const { plugins } = useHamur()
  return plugins.map(({ src, mode }, order) => ({ name: pluginName(src), file: src, mode: mode ?? "all", order }))
}

/** A server span as the SSR process of `hamur dev` recorded it. */
export type DevSpan = import("../server/telemetry/trace.ts").ReadonlySpan

/** The spans of `trace` (a 32-character trace id) among the newest 1000 the SSR processes of `hamur dev` recorded, oldest start first; empty outside `hamur dev`. Needs an active context. */
export function useDevSpans(trace: string): DevSpan[] {
  return [...(kitState(useHamur()).devSpans?.byTrace(trace) ?? [])]
}

export type { TaskRunRecord } from "../server/task.ts"

/** Every `pending` and `running` task run and the newest 200 settled ones from the SSR processes of `hamur dev`, newest `createdAt` first; `[]` outside `hamur dev`. Needs an active context. */
export function useDevTaskRuns(): import("../server/task.ts").TaskRunRecord[] {
  return kitState(useHamur()).devTaskRuns?.list() ?? []
}

/** Drops the pending in-process `enqueue` run `id` in the SSR process that holds it, a retired one included; `false` for an unknown or settled run, or one that started first; rejects when that process does not answer within 5 s. Needs an active context. */
export function cancelDevTaskRun(id: string): Promise<boolean> {
  const runs = kitState(useHamur()).devTaskRuns
  return runs ? runs.cancel(id) : Promise.resolve(false)
}

/** Sets `public.<key>` of the runtime config for every SSR process `hamur dev` starts until it restarts; resolves once one serves with it. */
export function setDevRuntimeConfig(path: string, value: unknown): Promise<void> {
  const bridge = kitState(useHamur()).devServerConfig
  const keys = typeof path === "string" ? path.split(".") : []
  if (keys[0] !== "public" || keys.length < 2 || keys.includes(""))
    throw new DiagnosticError(
      "HAMUR_E1279",
      diagnostic("HAMUR_E1279", {
        fn: "setDevRuntimeConfig",
        subject: `path ${JSON.stringify(path)}`,
        problem: 'must name a key of runtimeConfig.public, as "public.<key>"',
      }),
    )
  const unsafe = keys.find((key) => UNSAFE_KEYS.has(key))
  if (unsafe !== undefined)
    throw new DiagnosticError(
      "HAMUR_E1289",
      diagnostic("HAMUR_E1289", { subject: `setDevRuntimeConfig path ${JSON.stringify(path)}`, key: unsafe }),
    )
  const json = devEventJson(value)
  if ("problem" in json)
    throw new DiagnosticError(
      "HAMUR_E1288",
      diagnostic("HAMUR_E1288", {
        subject: `setDevRuntimeConfig(${JSON.stringify(path)}):`,
        problem: `value is not JSON (${json.problem})`,
      }),
    )
  const parsed: unknown = JSON.parse(json.json)
  const unsafeInValue = unsafeKey(parsed)
  if (unsafeInValue !== undefined)
    throw new DiagnosticError(
      "HAMUR_E1289",
      diagnostic("HAMUR_E1289", { subject: `setDevRuntimeConfig(${JSON.stringify(path)}): value`, key: unsafeInValue }),
    )
  if (!bridge) throw new DiagnosticError("HAMUR_E1271", diagnostic("HAMUR_E1271", { function: "setDevRuntimeConfig" }))
  return bridge.patchPublic(keys.slice(1), parsed)
}

/** Drops every `setDevRuntimeConfig` edit; resolves once an SSR process with the config file's values serves. */
export function resetDevRuntimeConfig(): Promise<void> {
  const bridge = kitState(useHamur()).devServerConfig
  if (!bridge)
    throw new DiagnosticError("HAMUR_E1271", diagnostic("HAMUR_E1271", { function: "resetDevRuntimeConfig" }))
  return bridge.reset()
}
