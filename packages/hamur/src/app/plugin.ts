import { keepsImports } from "../shared/memo-import.ts"
import type { AppContext, AppContextBase } from "./app.ts"
import { ran } from "./plugins-ran.ts"
import type { AppHooks } from "./hooks.ts"
import { watchSlow } from "./dev-warn.ts"
import type { HamurPluginNames } from "./registry.ts"
import { timed } from "./timing.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3049 } from "../shared/diagnostics/client/HAMUR_E3049.ts"
import { HAMUR_E3050 } from "../shared/diagnostics/client/HAMUR_E3050.ts"
import { HAMUR_E3051 } from "../shared/diagnostics/client/HAMUR_E3051.ts"
import { HAMUR_E3052 } from "../shared/diagnostics/client/HAMUR_E3052.ts"
import { HAMUR_E3053 } from "../shared/diagnostics/client/HAMUR_E3053.ts"

export { pluginsRan, type RanPlugin } from "./plugins-ran.ts"

/** What a plugin may provide: any key the app context does not already have. */
export type AppProvides = Record<string, unknown> & { [K in keyof AppContextBase]?: never }

export interface AppPluginResult<P extends AppProvides = AppProvides> {
  provide?: P
}

export type AppPlugin<P extends AppProvides = {}> = (
  app: AppContext,
) => void | AppPluginResult<P> | Promise<void | AppPluginResult<P>>

/** The object form of a plugin. */
export interface AppPluginObject<P extends AppProvides = {}> {
  name?: string
  order?: number
  parallel?: boolean
  dependsOn?: ([keyof HamurPluginNames] extends [never] ? string : keyof HamurPluginNames)[]
  hooks?: { [K in keyof AppHooks]?: AppHooks[K] }
  setup?(app: AppContext): void | AppPluginResult<P> | Promise<void | AppPluginResult<P>>
}

/** What a plugin provides, `{}` for one that provides nothing, including one that names no `provide`: `() => {}` infers `AppProvides` itself. */
export type ProvidesOf<T> =
  T extends AppPlugin<infer P>
    ? string extends keyof P
      ? {}
      : P
    : T extends AppPluginObject<infer P>
      ? string extends keyof P
        ? {}
        : P
      : {}

/** A `#hamur/plugins` entry; one without `load` is a plugin of the other side, kept so `dependsOn` may name it. */
export interface AppPluginRecord {
  name: string
  file?: string
  module?: true
  load?: () => Promise<{ default?: unknown }>
}

export function definePlugin<P extends AppProvides = {}>(plugin: AppPlugin<P>): AppPlugin<P>
export function definePlugin<P extends AppProvides = {}>(plugin: AppPluginObject<P>): AppPluginObject<P>
export function definePlugin<P extends AppProvides = {}>(
  plugin: AppPlugin<P> | AppPluginObject<P>,
): AppPlugin<P> | AppPluginObject<P> {
  return plugin
}

interface Entry {
  name: string
  file: string | undefined
  named: boolean
  module: boolean
  shown: string
  order: number
  dependsOn: string[]
  plugin: AppPluginObject | AppPlugin
}

function entryOf(record: AppPluginRecord, plugin: unknown): Entry {
  const base = {
    name: record.name,
    file: record.file,
    named: false,
    module: record.module === true,
    shown: record.file ?? record.name,
  }
  if (typeof plugin === "function") return { ...base, order: 0, dependsOn: [], plugin: plugin as AppPlugin }
  if (typeof plugin !== "object" || plugin === null) throw new DiagnosticError(HAMUR_E3049, { name: record.name })
  const object = plugin as AppPluginObject
  const named = typeof object.name === "string"
  return {
    ...base,
    name: named ? object.name! : record.name,
    named,
    order: typeof object.order === "number" ? object.order : 0,
    dependsOn: Array.isArray(object.dependsOn) ? object.dependsOn : [],
    plugin: object,
  }
}

/** `order` ascending, ties in list order, then each `dependsOn` moves a plugin after the plugins it names. */
function ordered(found: Entry[], elsewhere: Set<string>): Entry[] {
  const byName = new Map<string, Entry[]>()
  for (const entry of found) byName.set(entry.name, [...(byName.get(entry.name) ?? []), entry])
  const wanted = new Set(found.flatMap((entry) => entry.dependsOn))
  for (const [name, same] of byName) {
    const ambiguous =
      wanted.has(name) || same.some((entry) => entry.named) || same.filter((entry) => !entry.module).length > 1
    if (same.length > 1 && ambiguous)
      throw new DiagnosticError(HAMUR_E3050, { name, first: same[0]!.shown, second: same[1]!.shown })
  }
  for (const entry of found) {
    for (const name of entry.dependsOn)
      if (!byName.has(name) && !elsewhere.has(name))
        throw new DiagnosticError(HAMUR_E3051, { name: entry.name, dependency: name })
  }
  const entries = found.map((entry) => ({ ...entry, dependsOn: entry.dependsOn.filter((name) => byName.has(name)) }))
  const named = new Map<string, Entry[]>()
  for (const entry of entries) named.set(entry.name, [...(named.get(entry.name) ?? []), entry])
  const remaining = entries
    .map((entry, index) => ({ entry, index }))
    .sort((a, b) => a.entry.order - b.entry.order || a.index - b.index)
    .map(({ entry }) => entry)
  const placed = new Set<Entry>()
  const result: Entry[] = []
  while (remaining.length) {
    const next = remaining.findIndex((entry) =>
      entry.dependsOn.every((name) => named.get(name)!.every((dependency) => placed.has(dependency))),
    )
    if (next === -1) throw new DiagnosticError(HAMUR_E3052, { cycle: cycle(remaining, named).join(" → ") })
    const [entry] = remaining.splice(next, 1)
    placed.add(entry!)
    result.push(entry!)
  }
  return result
}

function cycle(remaining: Entry[], byName: Map<string, Entry[]>): string[] {
  const left = new Set(remaining)
  const path: Entry[] = []
  let entry = remaining[0]!
  while (!path.includes(entry)) {
    path.push(entry)
    entry = entry.dependsOn.flatMap((name) => byName.get(name)!).find((dependency) => left.has(dependency))!
  }
  return [...path.slice(path.indexOf(entry)), entry].map(({ name }) => name)
}

/** The name `dependsOn` names a plugin by: its `name` when its object form has one, else its record's. */
export function pluginNameOf(record: AppPluginRecord, plugin: unknown): string {
  const named = (plugin as { name?: unknown } | null)?.name
  return typeof plugin === "object" && typeof named === "string" ? named : record.name
}

/** The names a loaded plugin's object form lists in `dependsOn`. */
export function dependsOnOf(plugin: unknown): string[] {
  const list = typeof plugin === "object" && plugin !== null ? (plugin as AppPluginObject).dependsOn : undefined
  return Array.isArray(list) ? (list as string[]) : []
}

export async function withoutPlugins(app: AppContext, created = true): Promise<void> {
  if (!ran.has(app)) ran.set(app, [])
  if (created && !announced.has(app)) {
    announced.add(app)
    await app.hooks.callHook("app:created", app)
  }
}

/**
 * Runs the plugins of one side in plugin order; the first failure is thrown at once and no plugin starts after it. `created`:
 * `app:created` is called once they ran.
 */
export function runAppPlugins(records: AppPluginRecord[], app: AppContext, created = true): Promise<void> {
  return records.length ? runConfiguredPlugins(records, app, created) : withoutPlugins(app, created)
}

const running = new WeakMap<AppContext, Map<string, Promise<void>>>()
const announced = new WeakSet<AppContext>()
const registered = new WeakMap<AppContext, Set<string>>()

interface PluginOrder {
  entries: Entry[]
  dependencies: number[][]
  rank: Map<Entry, number>
}

const orders = new WeakMap<AppPluginRecord[], PluginOrder>()

async function pluginOrder(records: AppPluginRecord[]): Promise<PluginOrder> {
  const held = orders.get(records)
  if (held) return held
  const here = records.filter((record) => record.load)
  const elsewhere = new Set(records.filter((record) => !record.load).map((record) => record.name))
  const modules = await Promise.all(here.map((record) => record.load!()))
  const entries = ordered(
    here.map((record, index) => entryOf(record, modules[index]!.default)),
    elsewhere,
  )
  const rank = new Map(entries.map((entry, index) => [entry, index]))
  const dependencies = entries.map((entry) =>
    entry.dependsOn.flatMap((name) => entries.flatMap((other, i) => (other.name === name ? [i] : []))),
  )
  const order = { entries, dependencies, rank }
  if (keepsImports()) orders.set(records, order)
  return order
}

async function runConfiguredPlugins(records: AppPluginRecord[], app: AppContext, created: boolean): Promise<void> {
  const { entries, dependencies, rank } = await pluginOrder(records)
  const ranOn = ran.get(app) ?? []
  ran.set(app, ranOn)
  let hooked = registered.get(app)
  const execution = entries.map(({ plugin }) =>
    typeof plugin === "function"
      ? { parallel: false, setup: plugin }
      : {
          parallel: plugin.parallel === true,
          hooks: plugin.hooks,
          setup: typeof plugin.setup === "function" ? (app: AppContext) => plugin.setup!(app) : undefined,
        },
  )
  for (let i = 0; i < entries.length; i++) {
    const { file } = entries[i]!
    const { hooks } = execution[i]!
    if (!hooks || (file && hooked?.has(file))) continue
    if (file) {
      if (!hooked) registered.set(app, (hooked = new Set()))
      hooked.add(file)
    }
    for (const [name, fn] of Object.entries(hooks) as [keyof AppHooks, AppHooks[keyof AppHooks] | undefined][])
      if (typeof fn === "function") app.hooks.hook(name, fn)
  }
  let provided: Map<string, Entry> | undefined
  const errors: unknown[] = []
  let failed!: () => void
  const failure = new Promise<void>((resolve) => (failed = resolve))
  const fail = (error: unknown) => {
    if (!errors.includes(error)) errors.push(error)
    failed()
  }
  const provide = (entry: Entry, result: AppPluginResult | undefined) => {
    const values = result?.provide
    if (values == null) return
    for (const [key, value] of Object.entries(values)) {
      const other = provided?.get(key)
      const blamed = other && rank.get(other)! > rank.get(entry)! ? other : entry
      if (key in app) throw new DiagnosticError(HAMUR_E3053, { name: blamed.name, key })
      ;(provided ??= new Map()).set(key, entry)
      ;(app as unknown as Record<string, unknown>)[key] = value
    }
  }
  const pending = running.get(app) ?? new Map<string, Promise<void>>()
  running.set(app, pending)
  const runs: Promise<void>[] = []
  const start = async (index: number): Promise<void> => {
    const required = dependencies[index]!
    if (required.length) await Promise.all(required.map((other) => runs[other]!))
    const entry = entries[index]!
    const { name, file, dependsOn } = entry
    const { setup } = execution[index]!
    if (errors.length || (file && ranOn.some((prior) => prior.file === file))) return
    const prior = file && pending.get(file)
    if (prior) return prior.catch(fail)
    const run = async () => {
      if (setup)
        provide(
          entry,
          (await watchSlow("plugin", name, undefined, () => timed("plugin", name, () => setup(app)))) as
            AppPluginResult | undefined,
        )
      ranOn.push({ name, ...(file ? { file } : {}), dependsOn: dependsOn.slice() })
    }
    const task = run()
    if (file) pending.set(file, task)
    try {
      await task
    } catch (error) {
      fail(error)
    } finally {
      if (file) pending.delete(file)
    }
  }
  const parallel: Promise<void>[] = []
  for (let i = 0; i < entries.length; i++) {
    if (errors.length) break
    const run = start(i)
    runs.push(run)
    if (!execution[i]!.parallel) await Promise.race([run, failure])
    else {
      parallel.push(run)
      // One turn lets an immediate rejection of this setup land before the next plugin starts.
      await Promise.resolve()
    }
  }
  if (!errors.length) await Promise.race([Promise.all(parallel), failure])
  if (errors.length > 1) throw new AggregateError([...errors], `${errors.length} app plugins failed`)
  if (errors.length) throw errors[0]
  if (created && !announced.has(app)) {
    announced.add(app)
    await app.hooks.callHook("app:created", app)
  }
}
