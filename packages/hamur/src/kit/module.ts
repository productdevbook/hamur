import { DiagnosticError, diagnostic } from "../shared/diagnostics/index.ts"
import { HAMUR_E1297 } from "../shared/diagnostics/build/HAMUR_E1297.ts"
import { realpathSync } from "node:fs"
import { dirname, relative, resolve, sep } from "node:path"
import { pathToFileURL } from "node:url"
import type { HamurContext, HamurHooks } from "../build/context.ts"
import { issuePath } from "../app/action.ts"
import type { StandardSchemaV1 } from "../server/standard-schema.ts"
import type { ConfigModule, HamurModuleRouteRules, RouteRuleKey } from "../config/types.ts"
import { RESERVED_RULE_KEYS } from "../config/validate.ts"
import { show } from "../config/checks.ts"
import { shownPath } from "../config/errors.ts"
import { registerConfigFiles } from "../config/config-file.ts"
import { moduleTree, sourcesOf } from "../config/tree.ts"
import {
  callName,
  configSource,
  createModule,
  isModule,
  isUse,
  moduleFile,
  moduleLabel,
  sourceFiles,
} from "../config/use.ts"
import { bindingHooks, hookCount, type HookFn } from "../hooks/index.ts"
import { buildLogger, setBuildLogSink, type LogSinkFactory } from "../log/index.ts"
import { isPlainObject, merge } from "../shared/merge.ts"
import pkg from "../../package.json" with { type: "json" }
import { asModule, kitState, useHamur, withHamur } from "./context.ts"
import { importSource, isPackageSpecifier, packageNameOf } from "../config/imports.ts"

export { moduleFile, moduleLabel }

export interface ModuleMeta {
  /** The module's one name: the label in messages, the dedupe key and the door `#server/<name>`; modules with the same name run once. */
  name?: string
  /** The hooks this module calls and declares on `HamurHooks`, so a config `hooks` entry naming one is not an unknown hook. */
  hooks?: string[]
  /** The module's semver; `getModuleVersion` and the install record read it, else the version of its package. */
  version?: string
  /** Where the module runs; a `frameworks` or `presets` miss fails the build, a `hamur` range miss warns. */
  compatibility?: { hamur?: string; frameworks?: string[]; presets?: string[] }
}

export type ModuleHooks = { [K in keyof HamurHooks]?: HamurHooks[K] | HamurHooks[K][] }

/** What a call of a module gives, and what `use` lists: the module and the options it was called with. */
export interface ModuleUse<O = Record<string, any>> {
  readonly "~use": HamurModule<any, any> | ConfigModule
  readonly options: O
}

/** What `defineModule` takes: `T` is what `setup` gets, `In` what the call and `defaults` take, the schema's input. */
export interface ModuleDefinition<T extends Record<string, any> = Record<string, any>, In = T> {
  meta?: ModuleMeta
  /** Called once, before the merge, so a default may depend on `hamur.options`. */
  defaults?: Partial<In> | ((hamur: HamurContext) => Partial<In> | Promise<Partial<In>>)
  /** A Standard Schema for the merged options; its output is what `onUpgrade` and `setup` get, an issue fails the build. */
  schema?: StandardSchemaV1<In, T> | StandardSchemaV1<unknown, T>
  /** Registered just before `setup`, also for a module without one. */
  hooks?: ModuleHooks
  /** The modules this one needs, each called with its options; they install before it, and the app's options for them win. */
  use?: ModuleUse<any>[]
  /** `hamur dev` only: the first start that finds this module's `meta.name` absent from `<cacheDir>/modules.json`; runs before `setup`. */
  onInstall?(hamur: HamurContext): void | Promise<void>
  /** `hamur dev` only: `meta.version` differs from the recorded one; runs before `setup`. */
  onUpgrade?(hamur: HamurContext, options: T, previousVersion: string): void | Promise<void>
  setup?(options: T, hamur: HamurContext): void | Promise<void>
  /** The rule keys this module owns, read before any `setup`; a name the augmented `HamurModuleRouteRules` lacks fails `tsc`. */
  routeRuleKeys?: { readonly [K in keyof HamurModuleRouteRules]?: RouteRuleKey }
}

/** A module: its definition, and a function of its options that returns a use of it. */
export interface HamurModule<T extends Record<string, any> = Record<string, any>, In = T> extends ModuleDefinition<
  T,
  In
> {
  (options?: Partial<In>): ModuleUse<Partial<In>>
}

export function defineModule<In extends Record<string, any>, Out extends Record<string, any>>(
  definition: ModuleDefinition<Out, In> & { schema: StandardSchemaV1<In, Out> },
): HamurModule<Out, In>
export function defineModule<T extends Record<string, any> = Record<string, any>>(
  definition: ModuleDefinition<T>,
): HamurModule<T>
export function defineModule(definition: ModuleDefinition<any, any>): HamurModule<any, any> {
  return createModule(definition)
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

/** The files the modules of the tree come from, watched by `hamur dev`; a module made inside a function has none. */
export function moduleFiles(uses: readonly ModuleUse[]): string[] {
  return [...new Set(uses.flatMap((use) => sourceFiles(use["~use"])))]
}

const MODULE_REF = "hamur:module"

/** Uses as JSON for a build in another process, each module named by its file and export with its options; throws for a module no file exports. */
export async function usesToJson(uses: readonly unknown[], path = "use"): Promise<unknown[]> {
  return Promise.all(
    uses.map(async (use, index) => {
      if (!isUse(use)) return use
      const value = use["~use"]
      for (const file of sourceFiles(value)) {
        const exports = (await import(pathToFileURL(file).href)) as Record<string, unknown>
        const name = Object.keys(exports).find((key) => exports[key] === value)
        if (name !== undefined) return { [MODULE_REF]: file, export: name, options: use.options }
      }
      throw new DiagnosticError("HAMUR_E1291", diagnostic("HAMUR_E1291", { path, index }))
    }),
  )
}

/** The uses that {@link usesToJson} wrote, each module imported again and called with its options. */
export async function usesFromJson(list: unknown): Promise<ModuleUse[] | undefined> {
  if (!Array.isArray(list)) return undefined
  registerConfigFiles()
  return Promise.all(
    list.map(async (ref: unknown) => {
      if (!isPlainObject(ref) || !(MODULE_REF in ref)) return ref as ModuleUse
      const {
        [MODULE_REF]: file,
        export: name,
        options,
      } = ref as { [MODULE_REF]: string; export: string; options: object }
      const value = ((await import(pathToFileURL(file).href)) as Record<string, unknown>)[name]
      return (value as HamurModule)(options as never)
    }),
  )
}

/** The bare specifiers the configs import the modules of the tree by. */
function moduleSpecifiers(uses: readonly ModuleUse[]): string[] {
  const names = uses.flatMap((use) => {
    const specifier = importSource(use["~use"])?.specifier
    return specifier !== undefined && isPackageSpecifier(specifier) ? [specifier] : []
  })
  return [...new Set(names)]
}

export const modulePackages = (uses: readonly ModuleUse[]): string[] => [
  ...new Set(moduleSpecifiers(uses).map(packageNameOf)),
]

interface Loaded {
  module: HamurModule
  /** Every use of the module in the tree merged, before its `defaults`. */
  options: Record<string, unknown>
  /** The files whose uses gave the options, as messages show them. */
  sources: string[]
  /** The specifier of the config's import of the module. */
  entry?: string
  file?: string
  label: string
  packageName?: string
  version?: string
  ran: boolean
}

interface Install {
  byId: Map<unknown, Loaded>
  byName: Map<string, Loaded>
  byPackage: Map<string, Loaded>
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
        hooks: [],
        ruleKeys: new Map(),
        ruleKeyOwners: new Map(),
        next: {},
      }),
    )
  return install
}

/** Records a module of the tree, so `hasModule` and `getModuleVersion` see it before any `setup` runs. */
async function register(hamur: HamurContext, use: ModuleUse): Promise<Loaded> {
  const module = use["~use"] as HamurModule
  if (module.meta?.name === "authz")
    throw new DiagnosticError(
      "HAMUR_E1273",
      diagnostic("HAMUR_E1273", { fn: "module", name: '"authz"', owner: "the core" }),
    )
  const install = installOf(hamur)
  const entry = importSource(module)?.specifier
  const file = moduleFile(module)
  const owner =
    file === undefined
      ? undefined
      : await ownerPackage(file, [hamur.options.rootDir, ...hamur.options.layers.map((layer) => layer.rootDir)])
  const packageName =
    owner?.name ?? (entry !== undefined && isPackageSpecifier(entry) ? packageNameOf(entry) : undefined)
  const version = module.meta?.version ?? owner?.version
  const loaded: Loaded = {
    module,
    options: use.options,
    sources: sourcesOf(use),
    ...(entry === undefined ? {} : { entry }),
    ...(file === undefined ? {} : { file }),
    label: moduleLabel(module),
    ...(packageName === undefined ? {} : { packageName }),
    ...(version === undefined ? {} : { version }),
    ran: false,
  }
  install.byId.set(module, loaded)
  if (module.meta?.name) install.byName.set(module.meta.name, loaded)
  if (packageName) install.byPackage.set(packageName, loaded)
  return loaded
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

async function validate(loaded: Loaded, options: Record<string, unknown>): Promise<Record<string, unknown>> {
  const { schema } = loaded.module
  if (!schema) return options
  const result = await schema["~standard"].validate(options)
  if (!result.issues) return result.value as Record<string, unknown>
  const root = loaded.module.meta?.name ?? loaded.label
  const sources = loaded.sources.length ? ` (${loaded.sources.join(" › ")})` : ""
  throw new DiagnosticError(
    "HAMUR_E1296",
    result.issues
      .map((issue) =>
        diagnostic("HAMUR_E1296", {
          name: loaded.label,
          sources,
          path: [root, ...issuePath(issue.path)].join("."),
          issue: issue.message,
        }),
      )
      .join("\n"),
  )
}

async function run(hamur: HamurContext, loaded: Loaded): Promise<void> {
  const { module, entry, file } = loaded
  const install = installOf(hamur)
  loaded.ran = true
  install.hooks.push(...(module.meta?.hooks ?? []))
  const started = performance.now()
  const defaults = typeof module.defaults === "function" ? await module.defaults(hamur) : module.defaults
  const options = await validate(loaded, merge(loaded.options, defaults))
  const pageHooks = hookCount(hamur.hooks, "prerender:page")
  const owner = module.meta?.name ?? entry
  const own = <T>(fn: () => T): T => (owner === undefined ? fn() : asModule(hamur, owner, fn))
  const bind = (fn: HookFn): HookFn => (owner === undefined ? fn : (...args) => own(() => fn(...args)))
  for (const [name, fns] of Object.entries(module.hooks ?? {})) {
    for (const fn of Array.isArray(fns) ? fns : [fns])
      hamur.hooks.hook(name as keyof HamurHooks, bind(fn as HookFn) as never)
  }
  const state = kitState(hamur)
  const entryInfo = {
    name: loaded.label,
    ...(entry === undefined ? {} : { entry }),
    ...(file === undefined ? {} : { file }),
    ...(loaded.version === undefined ? {} : { version: loaded.version }),
    options: options as Record<string, unknown>,
    duration: 0,
  }
  state.modules.push(entryInfo)
  // a module run by installModule() hands these back to the module that called it
  const { currentModule, currentEntry, currentFile } = state
  state.currentModule = module.meta?.name
  state.currentEntry = entry ?? module.meta?.name
  state.currentFile = file
  const before = hamur.options.debug?.modules ? copyOptions(hamur.options) : undefined
  try {
    await lifecycle(hamur, loaded, options as Record<string, unknown>)
    await hamur.trace.step(`module:${loaded.label}`, () =>
      bindingHooks(hamur.hooks, bind, () => withHamur(hamur, () => own(() => module.setup?.(options, hamur)))),
    )
  } finally {
    Object.assign(state, { currentModule, currentEntry, currentFile })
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

async function installAll(hamur: HamurContext, list: Loaded[]): Promise<void> {
  const install = installOf(hamur)
  for (const loaded of list) readRuleKeys(install, loaded)
  for (const loaded of list) checkCompatibility(hamur, loaded)
  for (const loaded of list) await run(hamur, loaded)
}

/**
 * Runs the modules of the tree, `hamur.options.modules`, in their install order: each `setup` once, with the options of every
 * use merged over the module's `defaults`, after every module's rule keys are read and its compatibility is checked.
 */
export async function installModules(
  hamur: HamurContext,
): Promise<{ hooks: string[]; ruleKeys: ReadonlyMap<string, RouteRuleKey> }> {
  const install = installOf(hamur)
  setBuildLogSink(undefined)
  const list: Loaded[] = []
  for (const use of hamur.options.modules) list.push(await register(hamur, use))
  await installAll(hamur, list)
  await writeRecord(hamur)
  return { hooks: install.hooks, ruleKeys: install.ruleKeys }
}

/** The module rule keys read so far, each to its row; complete once `installModules` has read the module list. */
export function moduleRuleKeys(hamur: HamurContext): ReadonlyMap<string, RouteRuleKey> {
  return installOf(hamur).ruleKeys
}

/** Installs the module of `use` now, from a `setup`, with the use's options over its `defaults`; a module already installed is a no-op. */
export async function installModule(use: ModuleUse): Promise<void> {
  const hamur = useHamur()
  if (Object.isFrozen(hamur.options))
    throw new DiagnosticError("HAMUR_E1270", diagnostic("HAMUR_E1270", { function: "installModule" }))
  if (isModule(use) || configSource(use) !== undefined)
    throw new DiagnosticError("HAMUR_E1485", diagnostic("HAMUR_E1485", { name: callName(use) }))
  if (!isUse(use) || !isModule(use["~use"]))
    throw new DiagnosticError(
      "HAMUR_E1290",
      diagnostic("HAMUR_E1290", {
        label: `installModule(${show(use)})`,
        problem: "takes a use of a module: call the module, as in installModule(sitemap())",
      }),
    )
  const install = installOf(hamur)
  const known = (module: HamurModule): boolean =>
    install.byId.has(module) || (module.meta?.name !== undefined && install.byName.has(module.meta.name))
  if (known(use["~use"])) {
    buildLogger("hamur").debug(`Module "${moduleLabel(use["~use"])}" is already installed`)
    return
  }
  const state = kitState(hamur)
  const from =
    state.currentFile === undefined
      ? (state.currentModule ?? "installModule")
      : shownPath(hamur.options.rootDir, state.currentFile)
  const list: Loaded[] = []
  for (const found of await moduleTree([use], { rootDir: hamur.options.rootDir, from, known }))
    list.push(await register(hamur, found))
  await installAll(hamur, list)
}

/** `true` for a module of the tree or installed under `meta.name` or its package name `name`. */
export function hasModule(name: string): boolean {
  return moduleInstalled(useHamur(), name)
}

/** `hasModule` of a given context, for the build's own checks after the modules ran. */
export function moduleInstalled(hamur: HamurContext, name: string): boolean {
  const install = installOf(hamur)
  return install.byName.has(name) || install.byPackage.has(name)
}

/** The module of `meta.name` `name` as messages name it: its package when that is named after it, `@hamur/cms` for `cms`. */
export function moduleShown(hamur: HamurContext, name: string): string {
  const packageName = installOf(hamur).byName.get(name)?.packageName
  return packageName?.endsWith(`/${name}`) ? packageName : name
}

/** `meta.version`, else the version of the module's package; `undefined` for an unknown name. */
export function getModuleVersion(name: string): string | undefined {
  const install = installOf(useHamur())
  return (install.byName.get(name) ?? install.byPackage.get(name))?.version
}
