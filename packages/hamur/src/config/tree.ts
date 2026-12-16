import { realpath } from "node:fs/promises"
import { basename, dirname, join, sep } from "node:path"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { merge } from "../shared/merge.ts"
import { withDriverPaths } from "../storage/built-in.ts"
import { isObject, show } from "./checks.ts"
import { ConfigError, shownPath } from "./errors.ts"
import { firstPartyOfKey } from "./first-party.ts"
import { importSource, readImportSources } from "./imports.ts"
import type { ConfigContext, HamurConfig } from "./types.ts"
import {
  callName,
  configSource,
  isModule,
  isUse,
  moduleFile,
  moduleLabel,
  stringUse,
  type ConfigSource,
} from "./use.ts"
import { CONFIG_KEYS } from "./validate.ts"
import type { HamurModule, ModuleUse } from "../kit/module.ts"

/** A layer of the tree: its config as its function returned it, and its root. */
export interface TreeLayer {
  config: HamurConfig
  /** The folder of the `hamur.config.*` file that default-exports its config, or the root of the package it is in when that is not the app's. */
  root: string
  /** Its config file as messages show it. */
  shown: string
}

export interface Tree {
  /** The layers in pre-order, a layer before the layers it uses; the app is not one. */
  layers: TreeLayer[]
  /** The modules in install order, each a use whose options are every use of the module merged in pre-order. */
  modules: ModuleUse[]
}

/** One list of uses: `at` names the list in messages, `from` the file whose values they are, `prefix` starts each problem line. */
interface List {
  uses: unknown
  at: string
  from: string
  prefix: string
  file?: string
}

interface Found {
  module: HamurModule
  values: Array<{ options: Record<string, unknown>; from: string }>
  visited: boolean
}

interface Walk {
  rootDir: string
  context?: ConfigContext
  problems: string[]
  layers: TreeLayer[]
  roots: Set<string>
  byModule: Map<HamurModule, Found>
  byName: Map<string, Found>
  order: Found[]
  stack: Array<{ key: unknown; label: string }>
  known?: (module: HamurModule) => boolean
}

const sources = new WeakMap<ModuleUse, string[]>()

/** The files whose uses gave a module of the tree its options, the app first. */
export const sourcesOf = (use: ModuleUse): string[] => sources.get(use) ?? []

const REMOVED: Record<string, string> = {
  extends:
    'extends was removed; import the layer and use it: import base from "./layers/base/hamur.config.ts" and use: [base()]',
  modules: "modules was removed; list each module in use and pass its options to it: use: [sitemap({ … })]",
  moduleDependencies:
    "moduleDependencies was removed; a module lists the modules it needs in its own use: defineModule({ use: [sitemap({ … })] })",
  $production: "$production was removed; export a function and read the context: defineConfig(({ mode }) => ({ … }))",
  $development: "$development was removed; export a function and read the context: defineConfig(({ dev }) => ({ … }))",
  $test: "$test was removed; export a function and read the context: defineConfig(({ test }) => ({ … }))",
  $env: "$env was removed; export a function and read the context: defineConfig(({ mode }) => ({ … }))",
  dev: "dev is set by the command; read it from the context: defineConfig(({ dev }) => ({ … }))",
}

/** The keys a config may no longer hold, one line each: the lists and blocks the tree replaced, and `dev`. */
export function removedKeyProblems(config: HamurConfig | undefined, prefix = ""): string[] {
  if (!isObject(config)) return []
  return Object.keys(REMOVED)
    .filter((key) => Object.hasOwn(config, key))
    .map((key) => prefix + REMOVED[key])
}

/** The config a source gives for `context`: the object, or what its function returns. */
export async function configValue(source: ConfigSource, context: ConfigContext): Promise<HamurConfig> {
  return typeof source === "function" ? await source(context) : source
}

function cycle(walk: Walk, from: number, label: string): ConfigError {
  const labels = [...walk.stack.slice(from).map((entry) => entry.label), label]
  return new ConfigError("HAMUR_E1293", diagnostic("HAMUR_E1293", { cycle: labels.join(" → ") }))
}

function foundOf(walk: Walk, module: HamurModule): Found | undefined {
  const name = module.meta?.name
  const found = walk.byModule.get(module) ?? (name === undefined ? undefined : walk.byName.get(name))
  if (found) {
    walk.byModule.set(module, found)
    return found
  }
  if (walk.known?.(module)) return undefined
  const added: Found = { module, values: [], visited: false }
  walk.byModule.set(module, added)
  if (name !== undefined) walk.byName.set(name, added)
  return added
}

/** The use an entry of a list is, or `undefined` after a problem line for a module that was not called. */
function useOf(walk: Walk, value: unknown, at: string, list: List): ModuleUse | undefined {
  const shown = list.prefix ? { at: list.prefix.slice(0, -2) } : undefined
  if (typeof value === "string") {
    const { name, from } = stringUse(value)
    throw new ConfigError(
      "HAMUR_E0220",
      diagnostic("HAMUR_E0220", { at, value: JSON.stringify(value), name, from: JSON.stringify(from) }),
      shown,
    )
  }
  if (isModule(value) || configSource(value) !== undefined) {
    walk.problems.push(`${list.prefix}${at} is a module, not a use of one; call it: ${callName(value)}()`)
    return undefined
  }
  if (Array.isArray(value) && (isModule(value[0]) || configSource(value[0]) !== undefined))
    throw new ConfigError(
      "HAMUR_E1290",
      diagnostic("HAMUR_E1290", {
        label: at,
        problem: `is a [module, options] pair; call the module with its options: ${callName(value[0])}({ … })`,
      }),
      shown,
    )
  if (!isUse(value))
    throw new ConfigError(
      "HAMUR_E1290",
      diagnostic("HAMUR_E1290", {
        label: importSource(value)?.specifier ?? at,
        problem:
          typeof value === "function"
            ? "is a function; wrap it in defineModule({ setup }) and call the module"
            : `is ${show(value)}, not a use; call a module made by defineModule({ … })`,
      }),
      shown,
    )
  return value
}

/** Records every use of the lists in order, then visits each use's module or layer: the pre-order the options merge in. */
async function visit(walk: Walk, lists: List[]): Promise<void> {
  const children: Array<{ use: ModuleUse; list: List }> = []
  for (const list of lists) {
    if (list.uses === undefined) continue
    if (!Array.isArray(list.uses)) {
      walk.problems.push(`${list.prefix}${list.at} must be an array of uses (got ${show(list.uses)})`)
      continue
    }
    if (list.file) await readImportSources(list.file)
    for (const [index, value] of list.uses.entries()) {
      const use = useOf(walk, value, `${list.at}[${index}]`, list)
      if (!use) continue
      const target = use["~use"]
      if (isModule(target)) {
        const found = foundOf(walk, target)
        if (!found) continue
        found.values.push({ options: isObject(use.options) ? use.options : {}, from: list.from })
      } else if (moduleFile(target) === undefined)
        throw new ConfigError(
          "HAMUR_E0266",
          diagnostic("HAMUR_E0266", { at: `${list.at}[${index}]`, name: callName(target) }),
          list.prefix ? { at: list.prefix.slice(0, -2) } : undefined,
        )
      children.push({ use, list })
    }
  }
  for (const { use, list } of children) {
    const target = use["~use"]
    if (isModule(target)) await visitModule(walk, foundOf(walk, target)!, list.prefix)
    else await visitLayer(walk, target, list)
  }
}

async function visitModule(walk: Walk, found: Found, prefix: string): Promise<void> {
  const label = moduleLabel(found.module)
  const at = walk.stack.findIndex((entry) => entry.key === found)
  if (at >= 0) throw cycle(walk, at, label)
  if (found.visited) return
  found.visited = true
  if (Object.hasOwn(found.module, "moduleDependencies"))
    walk.problems.push(
      `${prefix}Module ${label}: moduleDependencies was removed; list the modules it needs in its use: defineModule({ use: [db()], … })`,
    )
  const file = moduleFile(found.module)
  const shown = file === undefined ? label : shownPath(walk.rootDir, file)
  walk.stack.push({ key: found, label })
  await visit(walk, [
    { uses: found.module.use, at: "use", from: shown, prefix: `${shown}: `, ...(file ? { file } : {}) },
  ])
  walk.stack.pop()
  walk.order.push(found)
}

/**
 * A layer's root: the folder of the nearest `package.json` above its config file, a package installed, linked or compiled to
 * `dist/`; the config file's folder when that `package.json` is the app's own or above it, or there is none.
 */
async function layerRoot(file: string, rootDir: string): Promise<string> {
  const dir = dirname(file)
  const app = await realpath(rootDir).catch(() => rootDir)
  for (let at = dir; ; at = dirname(at)) {
    if (await Bun.file(join(at, "package.json")).exists()) {
      const real = await realpath(at).catch(() => at)
      return real === app || app.startsWith(real.endsWith(sep) ? real : real + sep) ? dir : at
    }
    if (dirname(at) === at) return dir
  }
}

async function visitLayer(walk: Walk, layer: unknown, list: List): Promise<void> {
  const source = configSource(layer)!
  const file = moduleFile(layer)!
  if (!walk.context) {
    walk.problems.push(
      `${list.prefix}${callName(layer)}() is a layer; installModule installs modules, list the layer in use`,
    )
    return
  }
  const root = await layerRoot(file, walk.rootDir)
  const real = await realpath(root).catch(() => root)
  const shown = shownPath(walk.rootDir, file)
  const at = walk.stack.findIndex((entry) => entry.key === real)
  if (at >= 0) throw cycle(walk, at, walk.stack[at]!.label)
  if (walk.roots.has(real)) return
  walk.roots.add(real)
  const value = await configValue(source, walk.context)
  const prefix = `${shown}: `
  if (!isObject(value)) {
    walk.problems.push(`${prefix}defineConfig's function must return a config object (got ${show(value)})`)
    return
  }
  walk.problems.push(...removedKeyProblems(value, prefix))
  const config = withDriverPaths(value, dirname(file))
  walk.layers.push({ config, root, shown })
  walk.stack.push({ key: real, label: typeof config.name === "string" ? config.name : basename(root) })
  await visit(walk, [{ uses: config.use, at: "use", from: shown, prefix, file }])
  walk.stack.pop()
}

function treeModules(walk: Walk): ModuleUse[] {
  return walk.order.map((found) => {
    const given = found.values.filter((value) => Object.keys(value.options).length > 0)
    const use: ModuleUse = Object.freeze({
      "~use": found.module,
      options: merge<Record<string, unknown>>(...found.values.map((value) => value.options)),
    })
    sources.set(use, [...new Set((given.length ? given : found.values).map((value) => value.from))])
    return use
  })
}

function newWalk(rootDir: string, problems: string[], context?: ConfigContext): Walk {
  return {
    rootDir,
    ...(context ? { context } : {}),
    problems,
    layers: [],
    roots: new Set(),
    byModule: new Map(),
    byName: new Map(),
    order: [],
    stack: [],
  }
}

export interface TreeInput {
  rootDir: string
  context: ConfigContext
  /** Each problem line is pushed here, for the HAMUR_E0018 list. */
  problems: string[]
  app: HamurConfig
  /** The app's config file; none when the app has no config. */
  file?: string
  overrides?: HamurConfig
}

/**
 * The app, its layers and its modules as one tree: the overrides' `use` and the app's first, then each use in list order, a
 * layer before the layers it uses. A module installs once, at its first place, after its own `use`; a layer loads once, by the
 * real path of its root.
 */
export async function buildTree(input: TreeInput): Promise<Tree> {
  const { rootDir, problems } = input
  const walk = newWalk(rootDir, problems, input.context)
  const realRoot = await realpath(rootDir).catch(() => rootDir)
  walk.roots.add(realRoot)
  const shown = input.file ? shownPath(rootDir, input.file) : "hamur.config.ts"
  problems.push(...removedKeyProblems(input.app))
  walk.stack.push({ key: realRoot, label: input.app.name ?? basename(rootDir) })
  await visit(walk, [
    { uses: input.overrides?.use, at: "overrides.use", from: "overrides", prefix: "overrides: " },
    { uses: input.app.use, at: "use", from: shown, prefix: "", ...(input.file ? { file: input.file } : {}) },
  ])
  const names = new Set(walk.order.flatMap((found) => found.module.meta?.name ?? []))
  const core = new Set<string>(CONFIG_KEYS)
  const configs: Array<[HamurConfig, string]> = [
    [input.app, ""],
    ...walk.layers.map((layer): [HamurConfig, string] => [layer.config, `${layer.shown}: `]),
  ]
  if (input.overrides) configs.push([input.overrides, "overrides: "])
  for (const [config, prefix] of configs) {
    for (const key of Object.keys(config)) {
      if (core.has(key)) continue
      const first = firstPartyOfKey(key)
      if (names.has(key))
        problems.push(`${prefix}${key} is the options of a module; pass them to it: use: [${key}({ … })]`)
      else if (first)
        problems.push(
          `${prefix}${key} is the options of ${first.package}; import it and use it: import ${first.bind} from "${first.package}" and use: [${first.bind}({ … })]`,
        )
    }
  }
  return { layers: walk.layers, modules: treeModules(walk) }
}

/** The modules a use installs that `known` does not hold, in install order, for `installModule`; a module's own `use` comes before it. */
export async function moduleTree(
  uses: ModuleUse[],
  options: { rootDir: string; from: string; known: (module: HamurModule) => boolean },
): Promise<ModuleUse[]> {
  const problems: string[] = []
  const walk = { ...newWalk(options.rootDir, problems), known: options.known }
  await visit(walk, [{ uses, at: "installModule", from: options.from, prefix: "" }])
  if (problems.length)
    throw new ConfigError(
      "HAMUR_E0018",
      diagnostic("HAMUR_E0018", { file: options.from, problems: problems.map((line) => `  ${line}`).join("\n") }),
    )
  return treeModules(walk)
}
