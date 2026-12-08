import type { HamurContext } from "./context.ts"
import { formatLog } from "../config/errors.ts"
import { missingDoorExport } from "./functions.ts"
import { serverOnlyGuard } from "./import-guard.ts"
import type { AdapterBuildContext } from "../adapter/types.ts"
import { kitState } from "../kit/context.ts"
import { withTransforms } from "./transforms.ts"
import { virtualMetafile, type BuildTarget } from "./vfs.ts"
import { importMapExternals } from "./import-map.ts"
import { peerPlugin } from "./peers.ts"
import { islandLibraryPlugins } from "./island-plugins.ts"
import { envDefines, envImportPlugin, reactDefines, reactOptions, staticEnvImport } from "./env.ts"
import { withIgnoreList } from "../shared/sourcemap.ts"
import { DiagnosticError } from "../shared/diagnostics.ts"
import { publicPathOf } from "../shared/public-url.ts"
import { cssModulesPlugin } from "./css-modules.ts"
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

export function assetsPath(hamur: HamurContext): string {
  const dir = hamur.options.app.buildAssetsDir.replace(/^\/*/, "").replace(/\/*$/, "")
  return dir ? `${dir}/` : ""
}

/** The prefix of every URL under `app.buildAssetsDir`: the CDN URL in a build that has one, else `app.baseURL`. */
export function publicPath(hamur: HamurContext): string {
  const { app, dev } = hamur.options
  return publicPathOf((!dev && app.cdnURL) || app.baseURL, app.buildAssetsDir)
}

/** `publicPath` on `app.baseURL`: what a worker URL needs, since a worker script must share the document's origin. */
export function basePublicPath(hamur: HamurContext): string {
  return publicPathOf(hamur.options.app.baseURL, hamur.options.app.buildAssetsDir)
}

export function defines(hamur: HamurContext, target: BuildTarget): Record<string, string> {
  const dev = hamur.options.dev
  return {
    "process.env.NODE_ENV": JSON.stringify(dev ? "development" : "production"),
    "import.meta.client": String(target === "client"),
    "import.meta.server": String(target === "server"),
    "import.meta.dev": String(dev),
    "import.meta.deprecations": String(dev),
    "import.meta.worker": "false",
    "import.meta.trustedTypes": String(
      target === "client" && !!hamur.options.server.csp && hamur.options.server.csp.trustedTypes !== false,
    ),
    "import.meta.appId": JSON.stringify(hamur.options.appId),
    ...envDefines(hamur.options, hamur.env, target),
    ...reactDefines(hamur.options),
    ...hamur.options.build.define,
  }
}

export { serverOnlyGuard }

export function adapterContext(hamur: HamurContext, target: BuildTarget, dev = hamur.options.dev): AdapterBuildContext {
  const { rootDir, buildDir } = hamur.options
  const style = kitState(hamur).stylePreprocessor
  return {
    target,
    dev,
    hmr: dev && hamur.options.devServer.hmr,
    rootDir,
    buildDir,
    ...(hamur.options.experimental.svelteAsync ? { svelteAsync: true } : {}),
    ...(hamur.options.experimental.reactCompiler ? { reactCompiler: true } : {}),
    ...(hamur.options.framework === "react" ? { react: reactOptions(hamur.options) } : {}),
    ...(style ? { preprocessStyle: style.preprocess } : {}),
  }
}

export function plugins(
  hamur: HamurContext,
  target: BuildTarget,
  assetUrl: (file: string) => Promise<string>,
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
      markdownPagePlugin(hamur),
      ...(target === "client" ? [cssModulesPlugin(hamur, "client")] : []),
      ...(hamur.adapter.plugins?.(adapterContext(hamur, target)) ?? []),
      ...islandLibraryPlugins(hamur, adapterContext(hamur, target)),
      ...hamur.options.build.plugins,
      peerPlugin(hamur, { target: target === "client" ? "browser" : "bun", define: defines(hamur, target) }),
    ],
    assetUrl,
    { guard, islands: true },
  )
}

/** A build failed because a file imports a name its door lacks: `hamur dev` stops serving the old output for it. */
export class DoorImportError extends DiagnosticError {}

/** `build.drop` of the side a production build serves; `hamur dev` keeps every call. */
function dropList(hamur: HamurContext | undefined, label: string): string[] {
  if (!hamur || hamur.options.dev) return []
  return hamur.options.build.drop[label === "client" || label === "worker" ? "client" : "server"] ?? []
}

/** Every candidate of the list sets `"sideEffects": false` in its latest release, so Bun's automatic mode already covers it. */
const BUILTIN_OPTIMIZE_IMPORTS: string[] = []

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
  const expand = (targets: ImportTargets) => new RegExp(importTargets(hamur, targets.files, side))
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
      { ...config, plugins: placeImportHooks(config.plugins ?? [], side, expand) },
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
  const result = await around(() =>
    Bun.build({
      ...config,
      ...(flags.length ? { features: [...new Set([...(config.features ?? []), ...flags])] } : {}),
      ...(drop.length ? { drop: [...new Set([...(config.drop ?? []), ...drop])] } : {}),
      ...(optimize.length ? { optimizeImports: optimize } : {}),
      throw: false,
    }),
  )
  if (result.metafile) result.metafile = virtualMetafile(result.metafile)
  if (!result.success) {
    const errors = result.logs.filter((log) => log.level === "error")
    const refusals = hamur ? errors.map((log) => missingDoorExport(hamur, log.message, log.position?.file)) : []
    const details = errors
      .map(
        (log, index) =>
          refusals[index] ??
          (hamur && staticEnvImport(hamur, log.message)) ??
          formatLog(hamur?.options.rootDir ?? config.root ?? process.cwd(), log),
      )
      .join("\n")
    const text = `The ${label} build failed:\n${details}`
    throw refusals.some(Boolean) ? new DoorImportError("HAMUR_E1177", text) : new DiagnosticError("HAMUR_E1178", text)
  }
  if (hamur?.options.build.sourcemapIgnoreList !== false && config.outdir) {
    await Promise.all(
      result.outputs
        .filter((artifact) => artifact.kind === "sourcemap")
        .map(async (artifact) =>
          Bun.write(artifact.path, JSON.stringify(withIgnoreList(JSON.parse(await artifact.text())))),
        ),
    )
  }
  return result
}
