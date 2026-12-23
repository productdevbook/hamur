import { diagnostic, DiagnosticError } from "../shared/diagnostics/index.ts"
import { dirname, join } from "node:path"
import type { BunPlugin } from "bun"
import type { Adapter, AdapterTransform } from "../adapter/types.ts"
import { shownPath } from "../config/errors.ts"
import { adapterLabel } from "../adapter/load.ts"
import { adapterLabelOf, adapterPackageOf, kitState } from "../kit/context.ts"
import { isInside } from "../dev/watch.ts"
import { runtimeName } from "../presets/index.ts"
import { oneTypeStep, sqliteGuardStep } from "./assets.ts"
import { assetUrlStep } from "./asset-url.ts"
import { asyncDataHandlerStep } from "./async-data-handlers.ts"
import { callSiteStep, type CallSiteScope } from "./call-sites.ts"
import type { HamurContext } from "./context.ts"
import { cssDirStep } from "./css-dir.ts"
import { cssImportsStep } from "./css-imports.ts"
import { lazyMarksStep } from "./lazy-marks.ts"
import { dynamicImportStep } from "./dynamic-import.ts"
import { entriesSteps } from "./entries-step.ts"
import { envReadsStep } from "./env-reads.ts"
import { featuresStep } from "./features.ts"
import { globStep } from "./glob.ts"
import { importCaseStep } from "./import-case.ts"
import type { ImportGuard } from "./import-guard.ts"
import { islandHotStep } from "./island-hot.ts"
import { islandImportsStep } from "./island-imports.ts"
import { islandOnlyStep } from "./island-only.ts"
import { fileLibraries, islandJsxSteps, reactCompilerOptOutStep } from "./island-plugins.ts"
import { foreignIslands } from "./islands.ts"
import { mdxStep } from "./mdx.ts"
import { realPath } from "./paths.ts"
import { adapterContext } from "./shared.ts"
import { workerStep } from "./workers.ts"
import {
  createChainCache,
  createInspectStore,
  matches,
  withChain,
  type ChainCache,
  type ChainStep,
  type InspectStore,
  type TransformOptions,
} from "./transform-chain.ts"
import type { BuildTarget } from "./vfs.ts"

const SCRIPT = /\.[cm]?[jt]sx?$/
const COMPILED = /\.(?:[cm]?[jt]sx?|vue|svelte)$/

export function callSiteScope(hamur: HamurContext, target: BuildTarget): CallSiteScope {
  const { serverDoors } = kitState(hamur)
  const source = adapterPackageOf(hamur)
  return {
    target,
    ...(target === "client" && source !== undefined ? { serverHead: source } : {}),
    rootDirs: [
      hamur.options.rootDir,
      ...hamur.options.layers.map((layer) => layer.rootDir),
      ...serverDoors.flatMap(({ root, file }) => [root, dirname(file)]),
    ],
  }
}

/**
 * An `addTransform` call as a step: without `filter.id` it sees script files, and compiled `.vue`/`.svelte`, outside `node_modules`;
 * never a module `hamur dev` writes for its own client code in `internal`, as no build shows it a `#hamur/` module.
 */
function userStep({ name, filter = {}, version, transform }: TransformOptions, internal: string[]): ChainStep {
  const id = filter.id
  return {
    name,
    files: id ?? SCRIPT,
    sees(path, namespace, loaded) {
      if (namespace === "file" && internal.some((dir) => isInside(path, dir))) return false
      const full = namespace === "file" ? path : `${namespace}:${path}`
      if (id) return matches(id, full)
      return matches(loaded ? COMPILED : SCRIPT, full) && !full.includes("/node_modules/")
    },
    ...(filter.code ? { code: filter.code } : {}),
    ...(version ? { version } : {}),
    async transform(code, { id: module, loader, target, dev, rootDir }) {
      try {
        return await transform(code, { id: module, loader, target, dev })
      } catch (error) {
        throw new DiagnosticError(
          "HAMUR_E1395",
          diagnostic("HAMUR_E1395", {
            name: JSON.stringify(name),
            file: shownPath(rootDir, module),
            message: error instanceof Error ? error.message : String(error),
          }),
          { cause: error },
        )
      }
    },
  }
}

/** An adapter's transform as a loader step, `label` naming the adapter; `scope` limits it to its library's files. */
export function adapterStep(
  { name, filter, version, transform }: AdapterTransform,
  label: string,
  scope?: (path: string, namespace: string) => boolean,
): ChainStep {
  if (version !== undefined && typeof version !== "function")
    throw new DiagnosticError(
      "HAMUR_E1396",
      diagnostic("HAMUR_E1396", {
        label,
        name: JSON.stringify(name),
        got: version === null ? "null" : typeof version,
      }),
    )
  return {
    name,
    files: filter.id,
    sees: (path, namespace) =>
      matches(filter.id, namespace === "file" ? path : `${namespace}:${path}`) && (!scope || scope(path, namespace)),
    ...(version ? { version: (id: string) => version(id) } : {}),
    transform: (code, { id, loader, target, dev }) => transform(code, { id, loader, target, dev }),
  }
}

/** Group (0) after `hamur:functions`: the framework's transforms, then each island library's, each limited to its library's files. */
function adapterSteps(hamur: HamurContext, target: BuildTarget, styleMarks: boolean): ChainStep[] {
  const listed = hamur.islandLibraries ?? []
  const contextOf = (adapter: Adapter) => adapterContext(hamur, target, hamur.options.dev, adapter, styleMarks)
  const own = (hamur.adapter.transforms?.(contextOf(hamur.adapter)) ?? []).map((transform) =>
    adapterStep(transform, adapterLabelOf(hamur), listed.length ? sees(hamur, hamur.adapter.name) : undefined),
  )
  if (!listed.length) return own
  const libraries = fileLibraries(hamur)
  return [
    ...own,
    ...listed.flatMap((adapter) => [
      ...(adapter.transforms?.(contextOf(adapter)) ?? []).map((transform) =>
        adapterStep(transform, adapterLabel(adapter.name), sees(hamur, adapter.name)),
      ),
      ...islandJsxSteps(adapter, libraries, hamur.options.dev && target === "client"),
    ]),
  ]
}

const sees =
  (hamur: HamurContext, adapter: string) =>
  (path: string, namespace: string): boolean =>
    fileLibraries(hamur).sees(adapter, path, namespace)

export interface ChainParts {
  readsHot?: ChainStep
  guard: ImportGuard
  /** The build that lists a page's stylesheets: its chain keeps its output apart from the server build's, and records no steps. */
  styleMarks?: boolean
  /** The `hamur dev` client: turns on `hamur:env-reads`, which warns through it. */
  warn?: (message: string) => void
}

const caches = new WeakMap<HamurContext, ChainCache>()
const styleCaches = new WeakMap<HamurContext, ChainCache>()
const inspections = new WeakMap<HamurContext, InspectStore>()

/** From now on every transform chain built for `hamur` records its steps in the returned store; plugins built earlier do not. */
export function enableInspect(hamur: HamurContext): InspectStore {
  let store = inspections.get(hamur)
  if (!store) inspections.set(hamur, (store = createInspectStore()))
  return store
}

export const inspectStoreOf = (hamur: HamurContext): InspectStore | undefined => inspections.get(hamur)

/** `dependents`: forgets `hamur dev`'s chain output of module `file` on both sides, so its next load runs the chain again. */
export function dropCachedTransforms(hamur: HamurContext, file: string): void {
  const cache = caches.get(hamur)
  cache?.delete(`client\0${file}`)
  cache?.delete(`server\0${file}`)
  styleCaches.get(hamur)?.delete(`server\0${file}`)
}

/**
 * The transform chain on `plugins` for one build side, `hamur:entries` before it (for an `.mdx` page, after `hamur:mdx`) and `hamur:entries-left` before the checks: (0) the loader steps (`hamur:functions`, `hamur:mdx`, `hamur:island-only`
 * in a server build, the adapters' transforms), (1) `enforce: "pre"` transforms, (2) transforms without `enforce`, (3) the core transforms
 * (`hamur:features` and `hamur:island-hot` in the dev client, `hamur:dynamic-import`, `hamur:glob`, `hamur:worker`
 * on the client side, `hamur:asset-url`, `hamur:async-data-handlers` in a static client build), (4) call sites, (5) `enforce: "post"` transforms, `hamur:import-case`, `hamur:css-imports` and `hamur:css-dir` on the client side, `hamur:react-compiler-opt-out` with `experimental.reactCompiler` and island libraries, (6) the checks, each group in registration order.
 */
export function withTransforms(
  hamur: HamurContext,
  target: BuildTarget,
  plugins: BunPlugin[],
  assetUrl: (file: string) => Promise<string>,
  { guard, warn, readsHot, styleMarks = false }: ChainParts,
): BunPlugin[] {
  const added = kitState(hamur).transforms.filter(
    (entry) => (entry.target ?? "both") === "both" || entry.target === target,
  )
  const { buildDir } = hamur.options
  const internal = hamur.options.dev
    ? [...new Set([buildDir, realPath(buildDir)])].map((dir) => join(dir, "dev", "virtual"))
    : []
  const group = (enforce?: "pre" | "post") =>
    added.filter((entry) => entry.enforce === enforce).map((entry) => userStep(entry, internal))
  const client = target === "client"
  const extract =
    client &&
    !hamur.options.dev &&
    hamur.options.build.extractAsyncDataHandlers &&
    runtimeName(hamur.options.preset) === "static"
  const checks = [
    ...(client ? [hamur.options.dev ? oneTypeStep(hamur) : sqliteGuardStep(hamur)] : []),
    ...(warn ? [envReadsStep(hamur.options.rootDir, warn)] : []),
    ...(foreignIslands(hamur).length ? [islandImportsStep(hamur)] : []),
    guard.importScan,
  ]
  const entries = entriesSteps(hamur)
  const steps = [
    entries.first,
    guard.functions,
    mdxStep(hamur, target),
    entries.mdx,
    ...adapterSteps(hamur, target, styleMarks),
    ...(target === "server" && !hamur.options.dev && hamur.islands?.length ? [islandOnlyStep(hamur, guard)] : []),
    ...group("pre"),
    ...group(),
    ...(hamur.options.dev && client ? [featuresStep(hamur), islandHotStep(hamur)] : []),
    ...(readsHot ? [readsHot] : []),
    dynamicImportStep(hamur, target),
    globStep(hamur),
    ...(client ? [workerStep(hamur)] : []),
    assetUrlStep(hamur, target, assetUrl),
    ...(extract ? [asyncDataHandlerStep(hamur)] : []),
    callSiteStep(callSiteScope(hamur, target)),
    ...group("post"),
    importCaseStep(hamur, target),
    ...(target === "server" && !hamur.options.dev && !styleMarks ? [lazyMarksStep(hamur)] : []),
    ...(client ? [cssImportsStep(hamur.options.rootDir), cssDirStep] : []),
    // Last, so no later step puts an import above the directive; the dev client is not compiled by the build's flag.
    ...(hamur.options.experimental.reactCompiler && hamur.islandLibraries?.length && !(client && hamur.options.dev)
      ? [reactCompilerOptOutStep(fileLibraries(hamur))]
      : []),
    entries.last,
    ...checks,
  ]
  let cache: ChainCache | undefined
  const kept = styleMarks ? styleCaches : caches
  if (hamur.options.dev) kept.set(hamur, (cache = kept.get(hamur) ?? createChainCache()))
  const inspect = styleMarks ? undefined : inspections.get(hamur)
  return withChain(steps, plugins, {
    target,
    dev: hamur.options.dev,
    rootDir: hamur.options.rootDir,
    ...(cache ? { cache } : {}),
    ...(inspect ? { inspect } : {}),
  })
}
