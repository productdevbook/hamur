import { dirname } from "node:path"
import type { HamurContext } from "./context.ts"
import { formatLog } from "../config/errors.ts"
import { missingDoorExport } from "./functions.ts"
import { serverOnlyGuard } from "./import-guard.ts"
import { devComponents, ServerComponents } from "../adapter/internal.ts"
import type { Adapter, AdapterBuildContext } from "../adapter/types.ts"
import { bindPlugins, kitState } from "../kit/context.ts"
import { withTransforms } from "./transforms.ts"
import { realPath, realSources } from "./paths.ts"
import type { BuildTarget } from "./vfs.ts"
import { importMapExternals } from "./import-map.ts"
import { peerPlugin } from "./peers.ts"
import { adapterRoots, libraryPlugins } from "./island-plugins.ts"
import { envImportPlugin, reactOptions, staticEnvImport } from "./env.ts"
import { targetDefines } from "./defines.ts"
import {
  decodeInlineMap,
  splitInlineMap,
  throughInlineMaps,
  withIgnoreList,
  withInlineMap,
  type SourceMapV3,
} from "../shared/sourcemap.ts"
import { DiagnosticError } from "../shared/diagnostics/index.ts"
import { publicPathOf } from "../shared/public-url.ts"
import { cssModulesPlugin } from "./css-modules.ts"
import { CSS_TARGET } from "./css-targets.ts"
import { markdownPagePlugin } from "./markdown-pages.ts"
import { timedPlugins, timesPlugins, type TraceArgs } from "./trace.ts"
import {
  carriedHooks,
  hookCounts,
  idleHookLine,
  importTargets,
  placeImportHooks,
  type HookCounts,
  type ImportTargets,
} from "./import-hooks.ts"
import { buildLogger } from "../log/index.ts"

/** `publicPath` on `app.baseURL`: what a worker URL needs, since a worker script must share the document's origin. */
export function basePublicPath(hamur: HamurContext): string {
  return publicPathOf(hamur.options.app.baseURL, hamur.options.app.buildAssetsDir)
}

export function defines(hamur: HamurContext, target: BuildTarget): Record<string, string> {
  return targetDefines(hamur.options, hamur.env, target)
}

export { serverOnlyGuard }

/** The build context of `adapter`, the framework's by default: its `roots` and `excluded`, and the experimental keys of its library; `styleMarks` in the build that lists stylesheets. */
export function adapterContext(
  hamur: HamurContext,
  target: BuildTarget,
  dev = hamur.options.dev,
  adapter: Adapter = hamur.adapter,
  styleMarks = false,
): AdapterBuildContext {
  const { rootDir, buildDir } = hamur.options
  const style = kitState(hamur).stylePreprocessor
  return {
    target,
    dev,
    // An island library's files take an edit as a remount of their islands; its adapter's hot code is for a page of its own.
    hmr: dev && hamur.options.devServer.hmr && adapter.name === hamur.adapter.name,
    rootDir,
    buildDir,
    ...adapterRoots(hamur, adapter.name),
    ...(styleMarks ? { styleMarks } : {}),
    ...(hamur.options.experimental.svelteAsync && adapter.name === "svelte" ? { svelteAsync: true } : {}),
    ...(hamur.options.experimental.reactCompiler && adapter.name === "react" ? { reactCompiler: true } : {}),
    ...(adapter.name === "react" ? { react: reactOptions(hamur.options) } : {}),
    ...(style ? { preprocessStyle: style.preprocess } : {}),
  }
}

export const serverBuilds = new WeakMap<HamurContext, { plugins?: Bun.BunPlugin[]; trimming?: boolean }>()

const devCaches = new WeakMap<HamurContext, ServerComponents>()

function devCache(hamur: HamurContext): ServerComponents {
  const previous = devCaches.get(hamur)
  if (previous) return previous
  const cache = new ServerComponents()
  devCaches.set(hamur, cache)
  hamur.hooks.hook("dev:change", ({ file }) => cache.delete(file))
  return cache
}

function adapterPlugins(hamur: HamurContext, target: BuildTarget, styleMarks: boolean): Bun.BunPlugin[] {
  const scope = target === "server" && !styleMarks && !hamur.options.dev ? serverBuilds.get(hamur) : undefined
  // An edge bundle between the first server pass and trim gets its own plugins.
  if (scope?.trimming && scope.plugins) return scope.plugins
  const created = libraryPlugins(hamur, (adapter) => {
    const ctx = adapterContext(hamur, target, hamur.options.dev, adapter, styleMarks)
    if (target === "server" && ctx.dev && !styleMarks)
      Object.defineProperty(ctx, devComponents, { get: () => devCache(hamur) })
    return ctx
  })
  if (scope && !scope.plugins) scope.plugins = created
  return created
}

export function plugins(
  hamur: HamurContext,
  target: BuildTarget,
  assetUrl: (file: string) => Promise<string>,
  styleMarks = false,
): Bun.BunPlugin[] {
  const guard = serverOnlyGuard(hamur, target)
  return withTransforms(
    hamur,
    target,
    [
      ...importMapExternals(hamur),
      ...(target === "server" && hamur.env?.declarations.length ? [envImportPlugin(hamur)] : []),
      guard.plugin,
      hamur.vfs.plugin(target),
      markdownPagePlugin(hamur, target),
      ...(target === "client" ? [cssModulesPlugin(hamur, "client")] : []),
      ...adapterPlugins(hamur, target, styleMarks),
      ...hamur.options.build.plugins,
      peerPlugin(hamur, { target: target === "client" ? "browser" : "bun", define: defines(hamur, target) }),
    ],
    assetUrl,
    { guard, styleMarks },
  )
}

/** A build failed because a file imports a name its door lacks: `hamur dev` stops serving the old output for it. */
export class DoorImportError extends DiagnosticError {}

/** `build.drop` of the side a production build serves; `hamur dev` keeps every call. */
function dropList(hamur: HamurContext | undefined, label: string): string[] {
  if (!hamur || hamur.options.dev) return []
  return hamur.options.build.drop[label === "client" || label === "worker" ? "client" : "server"] ?? []
}

/**
 * The packages without `"sideEffects": false` whose entries are pure barrels: `hamur`, whose modules keep their import-time
 * state, so a client chunk that imports one name of `hamur/adapter` loads that name's module, not every module the barrel names.
 */
const BUILTIN_OPTIMIZE_IMPORTS: string[] = ["hamur"]

/** `plugins` with their import hooks merged into the fewest registrations, each `{ files }` written from the app's files. */
export const placedHooks = (
  hamur: HamurContext,
  plugins: readonly Bun.BunPlugin[],
  side: BuildTarget,
): Bun.BunPlugin[] =>
  placeImportHooks(plugins, side, (targets: ImportTargets) => new RegExp(importTargets(hamur, targets.files, side)))

/**
 * One `Bun.build`; with `step` it is that step of the build trace, and under `--trace` the plugins of a client or server
 * build have their callbacks timed.
 */
export async function runBuild(
  config: Bun.BuildConfig,
  label: string,
  hamur?: HamurContext,
  step?: string,
): Promise<Bun.BuildOutput> {
  const hooks = hamur ? carriedHooks(config.plugins ?? []) : []
  if (!hamur || !hooks.length) return traceBuild(config, label, hamur, step)
  const side: BuildTarget = label === "server" ? "server" : "client"
  const before = hooks.map((hook) => [...hookCounts(hook)])
  const counts = () =>
    hooks.map((hook, at): HookCounts => {
      const [matched, ran, answered] = hookCounts(hook)
      const [m, r, a] = before[at]!
      return [matched - m!, ran - r!, answered - a!]
    })
  const args: TraceArgs = {}
  try {
    return await traceBuild(
      { ...config, plugins: placedHooks(hamur, config.plugins ?? [], side) },
      label,
      hamur,
      step,
      args,
    )
  } finally {
    const log = buildLogger("hamur")
    const seen = new Map<string, HookCounts>()
    counts().forEach((count, at) => seen.set(hooks[at]!.name, count))
    if (step) args.hooks = Object.fromEntries(seen)
    if (log.enabled("debug"))
      for (const [name, count] of seen) {
        const line = idleHookLine(name, count)
        if (line) log.debug(line)
      }
  }
}

async function traceBuild(
  config: Bun.BuildConfig,
  label: string,
  hamur: HamurContext | undefined,
  step: string | undefined,
  args: TraceArgs = {},
): Promise<Bun.BuildOutput> {
  if (!hamur || !step) return bundle(config, label, hamur)
  const { trace } = hamur
  const traced = (label === "client" || label === "server") && timesPlugins(trace)
  const timed = traced ? { ...config, plugins: timedPlugins(trace, label, config.plugins ?? []) } : config
  const name = step
  return bundle(timed, label, hamur, (build) =>
    trace.step(
      name,
      async () => {
        const result = await build()
        if (result.metafile) args.inputs = Object.keys(result.metafile.inputs).length
        args.outputs = result.outputs.length
        if (!result.success) args.failed = true
        return result
      },
      args,
    ),
  )
}

const TAILWIND_IMPORT = /Could not resolve: "tailwindcss["/]/
const TAILWIND_NOTE = '\n  "@hamur/tailwind" compiles Tailwind CSS: install it with its peers and add tailwind() to use'

async function bundle(
  config: Bun.BuildConfig,
  label: string,
  hamur?: HamurContext,
  around: (build: () => Promise<Bun.BuildOutput>) => Promise<Bun.BuildOutput> = (build) => build(),
): Promise<Bun.BuildOutput> {
  const flags = hamur?.options.build.features ?? []
  const drop = dropList(hamur, label)
  const optimize = [
    ...new Set([
      ...BUILTIN_OPTIMIZE_IMPORTS,
      ...(hamur?.options.build.optimizeImports ?? []),
      ...(config.optimizeImports ?? []),
    ]),
  ]
  const writesMaps = !!config.sourcemap && config.sourcemap !== "none"
  const production = !!hamur && !hamur.options.dev
  const result = await around(() =>
    Bun.build({
      ...((config.target ?? "browser") === "browser" ? { cssTarget: CSS_TARGET } : {}),
      // Not in dev, where the error overlay follows the inline map of a module itself, nor for the browser, whose maps would hold server code.
      ...(production && label === "server" && writesMaps ? { inputSourcemaps: true } : {}),
      ...config,
      ...(hamur && config.plugins ? { plugins: bindPlugins(hamur, config.plugins) } : {}),
      ...(flags.length ? { features: [...new Set([...(config.features ?? []), ...flags])] } : {}),
      ...(drop.length ? { drop: [...new Set([...(config.drop ?? []), ...drop])] } : {}),
      ...(optimize.length ? { optimizeImports: optimize } : {}),
      throw: false,
    }),
  )
  if (!result.success) {
    const errors = result.logs.filter((log) => log.level === "error")
    const refusals = hamur ? errors.map((log) => missingDoorExport(hamur, log.message, log.position?.file)) : []
    const details = errors
      .map(
        (log, index) =>
          refusals[index] ??
          (hamur && staticEnvImport(hamur, log.message)) ??
          formatLog(hamur?.options.rootDir ?? config.root ?? process.cwd(), log) +
            (TAILWIND_IMPORT.test(log.message) ? TAILWIND_NOTE : ""),
      )
      .join("\n")
    const text = `The ${label} build failed:\n${details}`
    throw refusals.some(Boolean) ? new DoorImportError("HAMUR_E1177", text) : new DiagnosticError("HAMUR_E1178", text)
  }
  const ignoreList = hamur?.options.build.sourcemapIgnoreList !== false
  const published = production && label === "client"
  const linked = production && !!config.outdir && realPath(config.outdir) !== config.outdir
  const corrected = (map: SourceMapV3, file: string): SourceMapV3 => {
    const placed = linked ? { ...map, sources: realSources(map.sources, dirname(file)) } : map
    return published ? throughInlineMaps(placed) : placed
  }
  if ((ignoreList || published || linked) && config.outdir) {
    await Promise.all(
      result.outputs
        .filter((artifact) => artifact.kind === "sourcemap")
        .map(async (artifact) => {
          const map = corrected(JSON.parse(await artifact.text()) as SourceMapV3, artifact.path)
          await Bun.write(artifact.path, JSON.stringify(ignoreList ? withIgnoreList(map) : map))
        }),
    )
  }
  if ((published || linked) && config.outdir && (config.sourcemap === "inline" || config.sourcemap === true)) {
    await Promise.all(
      result.outputs
        .filter((artifact) => artifact.path.endsWith(".js"))
        .map(async (artifact) => {
          const { code, encoded } = splitInlineMap(await artifact.text())
          const map = encoded === undefined ? undefined : decodeInlineMap(encoded)
          if (map) await Bun.write(artifact.path, withInlineMap(code, corrected(map, artifact.path)))
        }),
    )
  }
  return result
}
