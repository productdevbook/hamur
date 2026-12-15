import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import { HAMUR_E1297 } from "../shared/diagnostics/build/HAMUR_E1297.ts"
import { realpathSync } from "node:fs"
import { dirname, relative, resolve, sep } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import type { HamurContext, HamurHooks } from "../build/context.ts"
import { issuePath } from "../app/action.ts"
import type { StandardSchemaV1 } from "../server/standard-schema.ts"
import type { HamurModuleRouteRules, ModuleEntry, ModuleFunction, RouteRuleKey } from "../config/types.ts"
import { RESERVED_RULE_KEYS } from "../config/validate.ts"
import { show } from "../config/checks.ts"
import { hookCount } from "../hooks/index.ts"
import { buildLogger, setBuildLogSink, type LogSinkFactory } from "../log/index.ts"
import { isPlainObject, merge } from "../shared/merge.ts"
import pkg from "../../package.json" with { type: "json" }
import { kitState, useHamur, withHamur } from "./context.ts"
import { importSource, isPackageSpecifier, packageNameOf, readImportSources } from "../config/imports.ts"

export interface ModuleMeta {
  /** Modules with the same name run once. */
  name?: string
  /** The config key whose value is this module's options; `name` when absent. */
  configKey?: string
  /** The hooks this module calls and declares on `HamurHooks`, so a config `hooks` entry naming one is not an unknown hook. */
  hooks?: string[]
  /** The module's semver; `getModuleVersion` and the dependency ranges read it, else the version of its package. */
  version?: string
  /** Where the module runs; a `frameworks` or `presets` miss fails the build, a `hamur` range miss warns. */
  compatibility?: { hamur?: string; frameworks?: string[]; presets?: string[] }
}

export interface ModuleDependency {
  /** The dependency, imported in the dependent's file; installed before the dependent when no installed module matches the key. */
  module?: HamurModule<any> | ModuleFunction
  /** A semver range of the dependency's version; a miss warns. */
  version?: string
  optional?: boolean
  /** Win over the app's options for that module. */
  overrides?: Record<string, unknown>
  /** Lose to the app's options for that module. */
  defaults?: Record<string, unknown>
}

/** Keyed by the dependency's package name or `meta.name`. */
export type ModuleDependencies = Record<string, ModuleDependency>

export type ModuleHooks = { [K in keyof HamurHooks]?: HamurHooks[K] | HamurHooks[K][] }

export interface HamurModule<T extends Record<string, any> = Record<string, any>> {
  meta?: ModuleMeta
  /** Called once, before the merge, so a default may depend on `hamur.options`. */
  defaults?: Partial<T> | ((hamur: HamurContext) => Partial<T> | Promise<Partial<T>>)
  /** A Standard Schema for the merged options; its output is what `onUpgrade` and `setup` get, an issue fails the build. */
  schema?: StandardSchemaV1<any, T>
  /** Registered just before `setup`, also for a module without one. */
  hooks?: ModuleHooks
  /** Read before any `setup` runs: a listed dependency moves before this module, an installed but unlisted one is added. */
  moduleDependencies?: ModuleDependencies | ((hamur: HamurContext) => ModuleDependencies | Promise<ModuleDependencies>)
  /** `hamur dev` only: the first start that finds this module's `meta.name` absent from `<cacheDir>/modules.json`; runs before `setup`. */
  onInstall?(hamur: HamurContext): void | Promise<void>
  /** `hamur dev` only: `meta.version` differs from the recorded one; runs before `setup`. */
  onUpgrade?(hamur: HamurContext, options: T, previousVersion: string): void | Promise<void>
  setup?(options: T, hamur: HamurContext): void | Promise<void>
  /** The rule keys this module owns, read before any `setup`; a name the augmented `HamurModuleRouteRules` lacks fails `tsc`. */
  routeRuleKeys?: { readonly [K in keyof HamurModuleRouteRules]?: RouteRuleKey }
}

const SELF = fileURLToPath(import.meta.url)
const definedIn = new WeakMap<object, string>()

/** The file of the first stack frame outside this file: where `defineModule` was called. */
function callerFile(): string | undefined {
  for (const line of (new Error().stack ?? "").split("\n").slice(1)) {
    const found = /\(?((?:(?:file:\/\/)?\/|[A-Za-z]:[\\/])[^()]*?):\d+:\d+\)?$/.exec(line.trim())?.[1]
    if (found === undefined) continue
    const file = found.startsWith("file:") ? fileURLToPath(found) : found
    if (file !== SELF) return file
  }
  return undefined
}

export function defineModule<T extends Record<string, any> = Record<string, any>>(
  module: HamurModule<T>,
): HamurModule<T> {
  const file = callerFile()
  if (file !== undefined && !definedIn.has(module)) definedIn.set(module, file)
  return module
}

const moduleOf = (raw: ModuleEntry): unknown => (Array.isArray(raw) ? raw[0] : raw)

/** The file a module comes from, the one `defineModule` was called in, else the one a config imported it from. */
export function moduleFile(value: unknown): string | undefined {
  if ((typeof value !== "object" || value === null) && typeof value !== "function") return undefined
  return definedIn.get(value) ?? importSource(value)?.file
}

const realOf = (path: string): string => {
  try {
    return realpathSync(path)
  } catch {
    return path
  }
}

/**
 * The package that owns `file`, the nearest `package.json` with a name above it; none for a file of the app or a layer
 * outside `node_modules`, so a local module never takes the app's own package name.
 */
async function ownerPackage(file: string, roots: string[]): Promise<{ name: string; version?: string } | undefined> {
  const real = realOf(file)
  for (const root of roots.flatMap((dir) => [dir, realOf(dir)])) {
    const inside = relative(root, real)
    if (inside !== "" && !inside.startsWith("..") && !inside.split(sep).includes("node_modules")) return undefined
  }
  for (let dir = dirname(real); ; dir = dirname(dir)) {
    try {
      const json = (await Bun.file(resolve(dir, "package.json")).json()) as { name?: unknown; version?: unknown }
      if (typeof json.name === "string")
        return { name: json.name, ...(typeof json.version === "string" ? { version: json.version } : {}) }
    } catch {}
    if (dirname(dir) === dir) return undefined
  }
}

/** The files the configured modules come from, watched by `hamur dev`; an inline module has none. */
export function moduleFiles(modules: ModuleEntry[]): string[] {
  return modules.flatMap((raw) => moduleFile(moduleOf(raw)) ?? [])
}

const MODULE_REF = "hamur:module"

/** `modules` as JSON for a build in another process, each module named by its file and export; throws for an inline module. */
export async function modulesToJson(modules: readonly ModuleEntry[], path = "modules"): Promise<unknown[]> {
  return Promise.all(
    modules.map(async (raw, index) => {
      const value = moduleOf(raw)
      const files = [definedIn.get(value as object), importSource(value)?.file].filter(
        (file): file is string => file !== undefined,
      )
      for (const file of files) {
        const exports = (await import(pathToFileURL(file).href)) as Record<string, unknown>
        const name = Object.keys(exports).find((key) => exports[key] === value)
        if (name === undefined) continue
        const ref = { [MODULE_REF]: file, export: name }
        return Array.isArray(raw) ? [ref, raw[1]] : ref
      }
      throw new DiagnosticError("HAMUR_E1291", diagnostic("HAMUR_E1291", { path, index }))
    }),
  )
}

/** The `modules` that {@link modulesToJson} wrote, each imported again. */
export async function modulesFromJson(list: unknown): Promise<ModuleEntry[] | undefined> {
  if (!Array.isArray(list)) return undefined
  const load = async (ref: unknown): Promise<unknown> => {
    if (typeof ref !== "object" || ref === null || !(MODULE_REF in ref)) return ref
    const { [MODULE_REF]: file, export: name } = ref as { [MODULE_REF]: string; export: string }
    return ((await import(pathToFileURL(file).href)) as Record<string, unknown>)[name]
  }
  return Promise.all(
    list.map(async (raw) => (Array.isArray(raw) ? [await load(raw[0]), raw[1]] : await load(raw))),
  ) as Promise<ModuleEntry[]>
}

/** The bare specifiers a config imports the configured modules by. */
export function moduleSpecifiers(modules: readonly ModuleEntry[]): string[] {
  const names = modules.flatMap((raw) => {
    const specifier = importSource(moduleOf(raw))?.specifier
    return specifier !== undefined && isPackageSpecifier(specifier) ? [specifier] : []
  })
  return [...new Set(names)]
}

/** The name a module is shown by: `meta.name`, else the specifier of its import, else `(inline module)`. */
export function moduleLabel(raw: ModuleEntry): string {
  const value = moduleOf(raw)
  const name = typeof value === "object" && value !== null ? (value as HamurModule).meta?.name : undefined
  return name ?? importSource(value)?.specifier ?? "(inline module)"
}

export const modulePackages = (modules: readonly ModuleEntry[]): string[] => [
  ...new Set(moduleSpecifiers(modules).map(packageNameOf)),
]

const wrapped = new WeakMap<object, HamurModule>()

function toModule(value: unknown, label: string): HamurModule {
  if (typeof value === "function") {
    if (!wrapped.has(value)) wrapped.set(value, { setup: value as HamurModule["setup"] })
    return wrapped.get(value)!
  }
  if (value !== null && typeof value === "object" && (!("setup" in value) || typeof value.setup === "function"))
    return value as HamurModule
  throw new DiagnosticError(
    "HAMUR_E1290",
    diagnostic("HAMUR_E1290", { label, problem: "must be defineModule({ ... }) or a setup function" }),
  )
}

interface Loaded {
  module: HamurModule
  /** The specifier of the config's import of the module. */
  entry?: string
  inline: unknown
  file?: string
  label: string
  packageName?: string
  version?: string
  links?: Array<{ key: string; target: Loaded; dep: ModuleDependency }>
  dependents: Array<{ by: Loaded; dep: ModuleDependency }>
  checked: boolean
  ruleKeysRead: boolean
  ran: boolean
}

interface Install {
  byId: Map<unknown, Loaded>
  byName: Map<string, Loaded>
  byPackage: Map<string, Loaded>
  keys: string[]
  hooks: string[]
  /** Each module rule key to its row, in install order. */
  ruleKeys: Map<string, RouteRuleKey>
  ruleKeyOwners: Map<string, string>
  record?: Record<string, string>
  next: Record<string, string>
}

const installs = new WeakMap<HamurContext, Install>()

function installOf(hamur: HamurContext): Install {
  let install = installs.get(hamur)
  if (!install)
    installs.set(
      hamur,
      (install = {
        byId: new Map(),
        byName: new Map(),
        byPackage: new Map(),
        keys: [],
        hooks: [],
        ruleKeys: new Map(),
        ruleKeyOwners: new Map(),
        next: {},
      }),
    )
  return install
}

const idOf = (module: HamurModule): unknown => module.meta?.name ?? module

async function loadEntry(hamur: HamurContext, raw: unknown): Promise<{ loaded: Loaded; listed: boolean }> {
  const [value, inline] = Array.isArray(raw) ? raw : [raw, undefined]
  if (typeof value === "string")
    throw new DiagnosticError(
      "HAMUR_E1290",
      diagnostic("HAMUR_E1290", {
        label: JSON.stringify(value),
        problem: "is a string; import the module and pass it",
      }),
    )
  const source = importSource(value)
  const module = toModule(value, source?.specifier ?? "(inline module)")
  if ((module.meta?.configKey ?? module.meta?.name) === "authz")
    throw new DiagnosticError(
      "HAMUR_E1273",
      diagnostic("HAMUR_E1273", { fn: "module", name: '"authz"', owner: "the core" }),
    )
  const install = installOf(hamur)
  const known = install.byId.get(idOf(module))
  if (known) return { loaded: known, listed: true }
  const entry = source?.specifier
  const file = moduleFile(value)
  const owner =
    file === undefined
      ? undefined
      : await ownerPackage(file, [hamur.options.rootDir, ...hamur.options.layers.map((layer) => layer.rootDir)])
  const packageName =
    owner?.name ?? (entry !== undefined && isPackageSpecifier(entry) ? packageNameOf(entry) : undefined)
  const version = module.meta?.version ?? owner?.version
  const loaded: Loaded = {
    module,
    ...(entry === undefined ? {} : { entry }),
    inline,
    ...(file === undefined ? {} : { file }),
    label: moduleLabel(value as ModuleEntry),
    ...(packageName === undefined ? {} : { packageName }),
    ...(version === undefined ? {} : { version }),
    dependents: [],
    checked: false,
    ruleKeysRead: false,
    ran: false,
  }
  install.byId.set(idOf(module), loaded)
  if (module.meta?.name) install.byName.set(module.meta.name, loaded)
  if (packageName) install.byPackage.set(packageName, loaded)
  return { loaded, listed: false }
}

async function readDependencies(hamur: HamurContext, loaded: Loaded, found: Loaded[]): Promise<void> {
  if (loaded.links) return
  loaded.links = []
  const install = installOf(hamur)
  const declared = loaded.module.moduleDependencies
  const dependencies = typeof declared === "function" ? await declared(hamur) : declared
  for (const [key, dep] of Object.entries(dependencies ?? {})) {
    let target = install.byName.get(key) ?? install.byPackage.get(key)
    if (!target) {
      if (dep.module === undefined) {
        if (dep.optional) continue
        throw new DiagnosticError("HAMUR_E1292", diagnostic("HAMUR_E1292", { name: loaded.label, key }))
      }
      const from = definedIn.get(loaded.module) ?? loaded.file
      if (from !== undefined && moduleFile(dep.module) === undefined) await readImportSources(from)
      const added = await loadEntry(hamur, dep.module)
      target = added.loaded
      if (!added.listed) {
        found.push(target)
        await readDependencies(hamur, target, found)
      }
      if (!install.byName.has(key) && !install.byPackage.has(key)) install.byName.set(key, target)
    }
    loaded.links.push({ key, target, dep })
    target.dependents.push({ by: loaded, dep })
  }
}

function orderOf(roots: Loaded[], skip: (loaded: Loaded) => boolean): Loaded[] {
  const order: Loaded[] = []
  const done = new Set<Loaded>()
  const stack: Loaded[] = []
  const visit = (loaded: Loaded): void => {
    if (done.has(loaded) || skip(loaded)) return
    const at = stack.indexOf(loaded)
    if (at >= 0)
      throw new DiagnosticError(
        "HAMUR_E1293",
        diagnostic("HAMUR_E1293", { cycle: [...stack.slice(at), loaded].map((m) => m.label).join(" → ") }),
      )
    stack.push(loaded)
    for (const link of loaded.links ?? []) visit(link.target)
    stack.pop()
    done.add(loaded)
    order.push(loaded)
  }
  for (const root of roots) visit(root)
  return order
}

const RULE_KEY_NAME = /^[a-z][a-zA-Z\d]*$/

/** Adds the module's `routeRuleKeys` to the install's table, before any `setup` runs. */
function readRuleKeys(install: Install, loaded: Loaded): void {
  for (const [name, row] of Object.entries(loaded.module.routeRuleKeys ?? {}) as Array<[string, unknown]>) {
    if (RESERVED_RULE_KEYS.includes(name))
      throw new DiagnosticError("HAMUR_E1362", diagnostic("HAMUR_E1362", { module: loaded.label, key: name }))
    if (!RULE_KEY_NAME.test(name))
      throw new DiagnosticError("HAMUR_E1364", diagnostic("HAMUR_E1364", { module: loaded.label, key: name }))
    if (!isPlainObject(row) || (row.check !== undefined && typeof row.check !== "function"))
      throw new DiagnosticError(
        "HAMUR_E1365",
        diagnostic("HAMUR_E1365", { module: loaded.label, key: name, value: show(row) }),
      )
    const owner = install.ruleKeyOwners.get(name)
    if (owner !== undefined)
      throw new DiagnosticError(
        "HAMUR_E1363",
        diagnostic("HAMUR_E1363", { key: name, first: owner, second: loaded.label }),
      )
    install.ruleKeys.set(name, row as RouteRuleKey)
    install.ruleKeyOwners.set(name, loaded.label)
  }
}

function checkVersions(loaded: Loaded): void {
  for (const { key, target, dep } of loaded.links ?? []) {
    if (dep.version === undefined) continue
    const log = buildLogger("hamur")
    if (target.version === undefined)
      log.warn(
        diagnostic(
          "HAMUR_W1234",
          diagnostic("HAMUR_W1234", {
            module: loaded.label,
            key,
            range: dep.version,
            state: `"${key}" has no meta.version or package version`,
          }),
        ),
      )
    else if (!Bun.semver.satisfies(target.version, dep.version))
      log.warn(
        diagnostic(
          "HAMUR_W1234",
          diagnostic("HAMUR_W1234", {
            module: loaded.label,
            key,
            range: dep.version,
            state: `found ${target.version}`,
          }),
        ),
      )
  }
}

function checkCompatibility(hamur: HamurContext, loaded: Loaded): void {
  const wants = loaded.module.meta?.compatibility
  if (!wants) return
  const { framework, preset, dev } = hamur.options
  if (wants.frameworks && !wants.frameworks.includes(framework))
    throw new DiagnosticError(
      "HAMUR_E1294",
      diagnostic("HAMUR_E1294", {
        label: loaded.label,
        wants: wants.frameworks.join(", "),
        scope: "app",
        actual: framework,
      }),
    )
  if (wants.presets && !dev && !wants.presets.includes(preset))
    throw new DiagnosticError(
      "HAMUR_E1294",
      diagnostic("HAMUR_E1294", {
        label: loaded.label,
        wants: `the ${wants.presets.join(", ")} preset${wants.presets.length > 1 ? "s" : ""}`,
        scope: "build",
        actual: preset,
      }),
    )
  if (wants.hamur && !Bun.semver.satisfies(pkg.version, wants.hamur))
    buildLogger("hamur").warn(
      diagnostic(
        "HAMUR_W1235",
        diagnostic("HAMUR_W1235", { loaded: loaded.label, wants: wants.hamur, version: pkg.version }),
      ),
    )
}

const SLOW_SETUP = 5000

const recordFile = (hamur: HamurContext): string => resolve(hamur.options.cacheDir, "modules.json")

async function readRecord(hamur: HamurContext): Promise<Record<string, string>> {
  try {
    return (await Bun.file(recordFile(hamur)).json()) as Record<string, string>
  } catch {
    return {}
  }
}

async function lifecycle(hamur: HamurContext, loaded: Loaded, options: Record<string, unknown>): Promise<void> {
  const { module } = loaded
  const name = module.meta?.name
  const version = module.meta?.version
  if (!hamur.options.dev || name === undefined || version === undefined) return
  const install = installOf(hamur)
  install.record ??= await readRecord(hamur)
  install.next[name] = version
  const recorded = install.record[name]
  const kind = recorded === undefined ? "onInstall" : recorded !== version ? "onUpgrade" : undefined
  if (!kind) return
  try {
    await withHamur(hamur, () =>
      kind === "onInstall" ? module.onInstall?.(hamur) : module.onUpgrade?.(hamur, options, recorded!),
    )
  } catch (error) {
    throw new DiagnosticError(
      "HAMUR_E1295",
      diagnostic("HAMUR_E1295", {
        label: loaded.label,
        kind,
        reason: error instanceof Error ? error.message : String(error),
      }),
      { cause: error },
    )
  }
}

async function writeRecord(hamur: HamurContext): Promise<void> {
  const install = installOf(hamur)
  if (!hamur.options.dev || Object.keys(install.next).length === 0) return
  await Bun.write(recordFile(hamur), `${JSON.stringify({ ...install.record, ...install.next }, null, 2)}\n`)
}

async function validate(
  loaded: Loaded,
  key: string | undefined,
  options: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const { schema } = loaded.module
  if (!schema) return options
  const result = await schema["~standard"].validate(options)
  if (!result.issues) return result.value as Record<string, unknown>
  const root = key ?? loaded.label
  throw new DiagnosticError(
    "HAMUR_E1296",
    result.issues
      .map((issue) =>
        diagnostic("HAMUR_E1296", {
          name: loaded.label,
          path: [root, ...issuePath(issue.path)].join("."),
          issue: issue.message,
        }),
      )
      .join("\n"),
  )
}

async function run(hamur: HamurContext, loaded: Loaded, extra?: unknown): Promise<void> {
  const { module, entry, file } = loaded
  const install = installOf(hamur)
  loaded.ran = true
  const key = module.meta?.configKey ?? module.meta?.name
  if (key) install.keys.push(key)
  install.hooks.push(...(module.meta?.hooks ?? []))
  const fromConfig = key ? (hamur.options as unknown as Record<string, unknown>)[key] : undefined
  const defaults = typeof module.defaults === "function" ? await module.defaults(hamur) : module.defaults
  const merged = merge(
    ...loaded.dependents.map((d) => d.dep.overrides),
    extra as object | undefined,
    loaded.inline as object | undefined,
    fromConfig as object | undefined,
    ...loaded.dependents.map((d) => d.dep.defaults),
    defaults,
  )
  const options = await validate(loaded, key, merged)
  const pageHooks = hookCount(hamur.hooks, "prerender:page")
  for (const [name, fns] of Object.entries(module.hooks ?? {})) {
    for (const fn of Array.isArray(fns) ? fns : [fns]) hamur.hooks.hook(name as keyof HamurHooks, fn as never)
  }
  const state = kitState(hamur)
  const started = performance.now()
  const entryInfo = {
    name: loaded.label,
    ...(entry === undefined ? {} : { entry }),
    ...(file === undefined ? {} : { file }),
    ...(key === undefined ? {} : { configKey: key }),
    ...(loaded.version === undefined ? {} : { version: loaded.version }),
    options: options as Record<string, unknown>,
    duration: 0,
  }
  state.modules.push(entryInfo)
  state.currentModule = module.meta?.name
  state.currentEntry = entry ?? module.meta?.name
  state.currentFile = file
  const before = hamur.options.debug?.modules ? copyOptions(hamur.options) : undefined
  try {
    await lifecycle(hamur, loaded, options as Record<string, unknown>)
    await hamur.trace.step(`module:${loaded.label}`, () => withHamur(hamur, () => module.setup?.(options, hamur)))
  } finally {
    delete state.currentModule
    delete state.currentEntry
    delete state.currentFile
  }
  entryInfo.duration = performance.now() - started
  await applyLogSink(hamur)
  const log = buildLogger("hamur")
  if (before) {
    const after = hamur.options as unknown as Record<string, unknown>
    const changed = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(
      (name) => !sameValue(before[name], after[name]),
    )
    if (changed.length) log.info("module " + loaded.label + " changed " + changed.join(", "))
  }
  if (entryInfo.duration > SLOW_SETUP)
    log.warn(
      diagnostic(
        "HAMUR_W1236",
        diagnostic("HAMUR_W1236", { loaded: loaded.label, seconds: (entryInfo.duration / 1000).toFixed(1) }),
      ),
    )
  else log.debug(`Module "${loaded.label}" setup took ${Math.round(entryInfo.duration)} ms`)
  if (hookCount(hamur.hooks, "prerender:page") > pageHooks)
    state.prerenderPageBy.push(module.meta?.name ?? "a module without meta.name")
}

/** Plain objects and arrays copied all the way down, anything else kept as is: what `sameValue` compares a `setup`'s changes against. */
function copyValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(copyValue)
  if (isPlainObject(value))
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, copyValue(item)]))
  return value
}

function copyOptions(options: object): Record<string, unknown> {
  return copyValue(options) as Record<string, unknown>
}

function sameValue(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b))
    return a.length === b.length && a.every((item, index) => sameValue(item, b[index]))
  if (isPlainObject(a) && isPlainObject(b)) {
    const keys = Object.keys(a)
    return (
      keys.length === Object.keys(b).length && keys.every((key) => Object.hasOwn(b, key) && sameValue(a[key], b[key]))
    )
  }
  return Object.is(a, b)
}

/** The build logger switches to the sink `setLogSink` named when the `setup` that called it returns. */
async function applyLogSink(hamur: HamurContext): Promise<void> {
  const added = kitState(hamur).logSink
  if (!added || added.applied) return
  added.applied = true
  let factory: unknown
  try {
    factory = (await import(Bun.resolveSync(added.src, hamur.options.rootDir))).default
  } catch (error) {
    throw new DiagnosticError(
      HAMUR_E1297,
      { file: added.shown, reason: error instanceof Error ? error.message : String(error) },
      { cause: error },
    )
  }
  if (typeof factory !== "function")
    throw new DiagnosticError(HAMUR_E1297, { file: added.shown, reason: "it must default-export defineLogSink(…)" })
  setBuildLogSink(factory as LogSinkFactory)
}

async function installAll(hamur: HamurContext, roots: Loaded[], extra?: Map<Loaded, unknown>): Promise<void> {
  const found: Loaded[] = []
  for (const root of roots) await readDependencies(hamur, root, found)
  const order = orderOf([...roots, ...found], (loaded) => loaded.ran)
  const install = installOf(hamur)
  for (const loaded of order) {
    if (loaded.ruleKeysRead) continue
    loaded.ruleKeysRead = true
    readRuleKeys(install, loaded)
  }
  for (const loaded of order) {
    if (loaded.checked) continue
    loaded.checked = true
    checkVersions(loaded)
  }
  for (const loaded of order) checkCompatibility(hamur, loaded)
  for (const loaded of order) if (!loaded.ran) await run(hamur, loaded, extra?.get(loaded))
}

/**
 * Loads every `modules` entry, reads `moduleDependencies` (a dependency runs before its first dependent),
 * checks compatibility, then runs each `setup` once by `meta.name` (or by identity) with
 * `overrides over inline over config[configKey] over dependents' defaults over own defaults`.
 */
export async function installModules(
  hamur: HamurContext,
): Promise<{ keys: string[]; hooks: string[]; ruleKeys: ReadonlyMap<string, RouteRuleKey> }> {
  const install = installOf(hamur)
  setBuildLogSink(undefined)
  const roots: Loaded[] = []
  for (const raw of hamur.options.modules as ModuleEntry[]) {
    const { loaded, listed } = await loadEntry(hamur, raw)
    if (listed) buildLogger("hamur").debug(`Module "${loaded.label}" is listed twice; the first listing is used`)
    else roots.push(loaded)
  }
  await installAll(hamur, roots)
  await writeRecord(hamur)
  return { keys: install.keys, hooks: install.hooks, ruleKeys: install.ruleKeys }
}

/** The module rule keys read so far, each to its row; complete once `installModules` has read the module list. */
export function moduleRuleKeys(hamur: HamurContext): ReadonlyMap<string, RouteRuleKey> {
  return installOf(hamur).ruleKeys
}

/** Installs `entry` now, from a `setup`; a module already installed is a no-op. */
export async function installModule(entry: ModuleEntry, inlineOptions?: Record<string, unknown>): Promise<void> {
  const hamur = useHamur()
  if (Object.isFrozen(hamur.options))
    throw new DiagnosticError("HAMUR_E1270", diagnostic("HAMUR_E1270", { function: "installModule" }))
  const { loaded } = await loadEntry(hamur, entry)
  if (loaded.ran) {
    buildLogger("hamur").debug(`Module "${loaded.label}" is already installed`)
    return
  }
  await installAll(hamur, [loaded], new Map([[loaded, inlineOptions]]))
}

/** `true` for a module listed or installed under `meta.name` or its package name `name`. */
export function hasModule(name: string): boolean {
  return moduleInstalled(useHamur(), name)
}

/** `hasModule` of a given context, for the build's own checks after the modules ran. */
export function moduleInstalled(hamur: HamurContext, name: string): boolean {
  const install = installOf(hamur)
  return install.byName.has(name) || install.byPackage.has(name)
}

/** `meta.version`, else the version of the module's package; `undefined` for an unknown name. */
export function getModuleVersion(name: string): string | undefined {
  const install = installOf(useHamur())
  return (install.byName.get(name) ?? install.byPackage.get(name))?.version
}
