import { mkdir } from "node:fs/promises"
import { dirname, join, relative, resolve } from "node:path"
import { build as runBuild, closingAfter } from "../../build/build.ts"
import { createContext, type HamurContext } from "../../build/context.ts"
import { kitState } from "../../kit/context.ts"
import { reportVersionWarnings } from "../../build/peers.ts"
import { assetsPath } from "../../build/asset-name.ts"
import { realPathOf } from "../../build/paths.ts"
import { slashPath } from "../../shared/slash-path.ts"
import {
  createTrace,
  timePlugins,
  traceFile,
  type BuildTrace,
  type TraceArgs,
  type TraceMeta,
} from "../../build/trace.ts"
import { buildLogger } from "../../log/index.ts"
import { sourceDateEpoch } from "../../build/source-date.ts"
import { readInsights, type RouteInsight } from "../../build/analyze.ts"
import { applyRouteFilter, parseRoutePatterns } from "../../build/route-filter.ts"
import { formatPhases, formatReport, formatRules } from "../../build/route-report.ts"
import { analyzeChunks, chunkSizeWarning, formatSize, formatTable, listOutput } from "../../build/report.ts"
import type { HamurConfig } from "../../config/types.ts"
import { namedDirs, unreadWarner, warnMissing } from "../../dev/named-dirs.ts"
import { isInside, isWatched, watchFiles } from "../../dev/watch.ts"
import { ignoreOf } from "../../scan/ignore.ts"
import { archiveOutput } from "../archive.ts"
import { rebuilds } from "../rebuild.ts"
import { configuresHttps, dockerRuntime, writeDockerFiles, type DockerRuntime } from "../docker.ts"
import { flag } from "../../presets/listen.ts"
import { report, typecheck } from "../typecheck.ts"
import { CliError, defineCommand, type CommandContext, type OptionValues } from "../types.ts"
import { diagnostic } from "../../shared/diagnostics/index.ts"

const buildOptions = {
  preset: { type: "string" },
  dotenv: { type: "string" },
  mode: { type: "string" },
  typecheck: { type: "boolean" },
  analyze: { type: "string" },
  insights: { type: "string" },
  force: { type: "boolean" },
  trace: { type: "boolean" },
  watch: { type: "boolean" },
  routes: { type: "string" },
  docker: { type: "boolean" },
  archive: { type: "boolean" },
  "check-links": { type: "boolean" },
  debug: { type: "boolean" },
} as const

const generateOnlyOptions = { "debug-prerender": { type: "boolean" } } as const

type BuildOptions = typeof buildOptions & typeof generateOnlyOptions

/** `hamur build` and `hamur generate`: one production build with the given config overrides. */
export async function buildWith(
  ctx: CommandContext<BuildOptions>,
  overrides: HamurConfig = {},
  generate = false,
): Promise<number | void> {
  if (ctx.values.archive && ctx.values.watch) throw new CliError("HAMUR_E0075", diagnostic("HAMUR_E0075", {}))
  sourceDateEpoch(process.env)
  if (ctx.values.watch) return watchBuild(ctx, overrides, generate)
  // A rebuild of `--watch` is a child process: its parent skips what this build writes.
  return buildOnce(ctx, overrides, generate, (hamur) => void process.send?.({ generated: generatedDirs(hamur) }))
}

const WATCH_ARM_MS = 2000

interface RebuildMessage {
  generated: string[]
}

const generatedDirs = ({ options }: HamurContext): string[] => [options.outputDir, options.buildDir, options.cacheDir]

async function watchBuild(
  ctx: CommandContext<BuildOptions>,
  overrides: HamurConfig,
  generate: boolean,
): Promise<number> {
  if (ctx.values.docker) throw new CliError("HAMUR_E0076", diagnostic("HAMUR_E0076", {}))
  ctx.out.stream()
  let latest: HamurContext | undefined
  const first = async () => {
    const started = performance.now()
    try {
      const code = await buildOnce(ctx, overrides, generate, (hamur) => void (latest = hamur))
      if (code === undefined) ctx.out.line(`Built in ${Math.round(performance.now() - started)} ms`)
    } catch (error) {
      process.stderr.write(`error: ${error instanceof Error ? error.message : String(error)}\n`)
      if (ctx.debug && error instanceof Error && error.stack) process.stderr.write(`${error.stack}\n`)
    }
  }
  await first()
  const generated = new Set(latest ? generatedDirs(latest) : [])
  let child: Bun.Subprocess | undefined
  const rerun = async () => {
    const started = performance.now()
    const args = [process.argv[1]!, generate ? "generate" : "build", ctx.root]
    for (const name of ["preset", "dotenv", "mode", "routes"] as const) {
      const value = ctx.values[name]
      if (typeof value === "string") args.push(`--${name}`, value)
    }
    for (const name of ["typecheck", "force", "trace", "debug", "debug-prerender", "check-links"] as const)
      if (ctx.values[name] === true || (name === "debug" && ctx.debug)) args.push(`--${name}`)
    for (const name of ["analyze", "insights"] as const) {
      const value = ctx.values[name]
      if (typeof value === "string") args.push(`--${name}=${value}`)
    }
    if (ctx.config.configFile !== undefined) args.push("--config", ctx.config.configFile)
    for (const entry of ctx.config.set ?? []) args.push("--set", entry)
    if (ctx.config.logLevel !== undefined) args.push("--log-level", ctx.config.logLevel)
    args.push("--format", ctx.out.format)
    child = Bun.spawn([process.execPath, ...args], {
      stdin: "ignore",
      stdout: "inherit",
      stderr: "inherit",
      ipc: (message: RebuildMessage) => {
        for (const dir of message.generated) generated.add(dir)
      },
    })
    const code = await child.exited
    child = undefined
    if (code === 0) ctx.out.line(`Rebuilt in ${Math.round(performance.now() - started)} ms`)
  }
  const queue = rebuilds(rerun)
  const root = resolve(ctx.root)
  const dirs = [...new Set([root, ...(latest?.options.layers ?? []).map((layer) => layer.rootDir)])]
  const named = namedDirs(latest ? kitState(latest).watchDirs : [], [...generated])
  const shownFrom = latest?.options.rootDir ?? root
  warnMissing(named, shownFrom, (dir) => isWatched(dir, dirs))
  if (!latest)
    ctx.out.line(
      "The config or a module failed, so only the app's directory is watched: restart after the fix to watch layers and the directories modules name",
    )
  const watcher = watchFiles(
    dirs,
    () => queue.trigger(),
    undefined,
    (file, directory) =>
      [...generated].some((dir) => isInside(file, dir)) ||
      (latest !== undefined && ignoreOf(latest.options).ignored(file, directory)),
    undefined,
    { named, unread: unreadWarner(shownFrom) },
  )
  await watcher.armed(WATCH_ARM_MS)
  ctx.out.line("Watching for changes")
  await new Promise<void>((done) => {
    for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, done)
  })
  queue.stop()
  watcher.close()
  child?.kill()
  return 0
}

type AnalyzeMode = "text" | "html" | "json"

function analyzeOf(values: OptionValues<BuildOptions>): { mode?: AnalyzeMode; insights?: string } {
  const mode = values.analyze
  const insights = values.insights
  if (mode !== undefined && mode !== "text" && mode !== "html" && mode !== "json")
    throw new CliError("HAMUR_E0077", diagnostic("HAMUR_E0077", { mode: JSON.stringify(mode) }))
  if (insights !== undefined && mode !== "html") throw new CliError("HAMUR_E0078", diagnostic("HAMUR_E0078", {}))
  return { mode, insights }
}

async function readInsightsFile(file: string): Promise<RouteInsight[]> {
  const source = Bun.file(file)
  if (!(await source.exists())) throw new CliError("HAMUR_E0079", diagnostic("HAMUR_E0079", { file }))
  try {
    return readInsights(await source.text(), file)
  } catch (error) {
    throw new CliError("HAMUR_E0080", error instanceof Error ? error.message : String(error))
  }
}

function routePatterns(value: string | boolean): string[] {
  const patterns = parseRoutePatterns(typeof value === "string" ? value : "")
  if (typeof patterns === "string") throw new CliError("HAMUR_E0081", patterns)
  return patterns
}

async function buildOnce(
  { root, values, debug, config, out }: CommandContext<BuildOptions>,
  overrides: HamurConfig,
  generate: boolean,
  onContext?: (hamur: HamurContext) => void,
): Promise<number | void> {
  const started = performance.now()
  process.env.NODE_ENV = "production"
  const analyze = analyzeOf(values)
  const routes = values.routes === undefined ? undefined : routePatterns(values.routes)
  const debugPrerender = values["debug-prerender"] === true
  if (generate && values["check-links"] === true) throw new CliError("HAMUR_E0082", diagnostic("HAMUR_E0082", {}))
  const insights = analyze.insights === undefined ? undefined : await readInsightsFile(analyze.insights)
  const trace = createTrace()
  trace.add("startup", 0, started)
  const traced = values.trace === true
  if (traced) timePlugins(trace)
  let context: HamurContext | undefined
  let wrote = false
  const writeTraceTo = async (write: (line: string) => void, cache?: TraceMeta["cache"]) => {
    wrote = true
    // Before the config resolves, the output directory is the default one under the root.
    const file = join(context?.options.outputDir ?? resolve(root, ".output"), "trace.json")
    await writeTrace(trace, file, write, {
      command: generate ? "generate" : "build",
      preset: context?.options.preset ?? (typeof values.preset === "string" ? values.preset : ""),
      cache: cache ?? (context?.options.build.cache && !analyze.mode ? "miss" : "off"),
    })
  }
  const toStderr = (line: string) => process.stderr.write(`${line}\n`)
  try {
    const hamur = await createContext({
      rootDir: root,
      dev: false,
      dotenv: values.dotenv,
      mode: values.mode,
      overrides: {
        ...overrides,
        ...(values.preset ? { preset: values.preset } : {}),
        ...(debugPrerender
          ? {
              build: { minify: false, sourcemap: "linked" as const },
              prerender: { concurrency: 1, workers: 1, failOnError: true },
            }
          : {}),
      },
      generate,
      debug,
      trace,
      progress: out.progress,
      ...config,
    })
    context = hamur
    reportVersionWarnings(hamur.options.rootDir)
    onContext?.(hamur)
    let docker = undefined as DockerRuntime | undefined
    const outputs = await closingAfter(hamur, async () => {
      docker = values.docker ? dockerRuntime(hamur.options.preset) : undefined
      if (routes) {
        const { routes: kept, filter } = applyRouteFilter(hamur.routes, routes, hamur.options.app.caseSensitive)
        if (filter.served === 0)
          throw new CliError("HAMUR_E0083", diagnostic("HAMUR_E0083", { values: JSON.stringify(values.routes) }))
        hamur.routes = kept
        hamur.routeFilter = filter
      }
      if (values.typecheck || hamur.options.build.typecheck) {
        const code = report(await typecheck(hamur), out)
        if (code !== 0) return code
      }
      return runBuild(hamur, {
        force: values.force === true,
        debug: debugPrerender,
        buildRefused: docker !== undefined,
        checkLinks: values["check-links"] === true,
        ...(analyze.mode ? { analyze: { mode: analyze.mode, insights } } : {}),
      })
    })
    if (typeof outputs === "number") {
      if (traced) await writeTraceTo(toStderr)
      return outputs
    }
    const tableArgs: TraceArgs = {}
    const files = await trace.step("size-table", () => listOutput(hamur, tableArgs), tableArgs)
    for (const line of formatTable(files, { assetsPath: assetsPath(hamur), all: debug })) out.detail(line)
    for (const line of formatReport(outputs.report)) out.detail(line)
    if (debug) for (const line of [...formatRules(hamur), ...formatPhases(outputs.report)]) out.detail(line)
    const outputDir = relative(hamur.options.rootDir, hamur.options.outputDir) || "."
    out.result({ outputDir, preset: hamur.options.preset, files, report: outputs.report })
    if (traced) await writeTraceTo(out.line, outputs.report.cache)
    const warning =
      outputs.client.metafile && chunkSizeWarning(outputs.client.metafile, hamur.options.build.chunkSizeWarningLimit)
    if (warning) out.line(warning)
    if (analyze.mode === "text" && outputs.client.metafile) {
      out.detail("")
      out.detail("Largest modules per client chunk:")
      for (const line of analyzeChunks(outputs.client.metafile, hamur.options.rootDir)) out.detail(line)
      out.detail("")
    }
    for (const file of outputs.analyzed ?? []) out.line(`Wrote ${slashPath(relative(process.cwd(), file)) || file}`)
    if (hamur.prerenderSummary) out.line(hamur.prerenderSummary)
    if (hamur.fileOnlySummary) out.line(hamur.fileOnlySummary)
    if (docker)
      await writeDockerFiles(hamur.options.rootDir, docker, out.line, {
        http3: flag(process.env, "HAMUR_HTTP3", hamur.options.server.http3),
        https: configuresHttps(hamur.options.server.https),
        outputDir: slashPath(outputDir),
      })
    if (values.archive) {
      const { file, size } = await archiveOutput(hamur.options.outputDir)
      const shown = (path: string) => relative(hamur.options.rootDir, path) || path
      out.line("Archived " + shown(hamur.options.outputDir) + " → " + shown(file) + " (" + formatSize(size) + ")")
    }
    out.summary(
      `Built ${outputDir} for the ${hamur.options.preset} preset in ${((performance.now() - started) / 1000).toFixed(1)} s`,
    )
    out.detail(`Built ${hamur.options.outputDir}`)
  } catch (error) {
    if (traced && !wrote) await writeTraceTo(toStderr)
    throw error
  }
}

async function writeTrace(
  trace: BuildTrace,
  file: string,
  write: (line: string) => void,
  meta: TraceMeta,
): Promise<void> {
  const shown = slashPath(relative(process.cwd(), realPathOf(file))) || file
  try {
    await mkdir(dirname(file), { recursive: true })
    await Bun.write(file, traceFile(trace, meta))
    write(`Wrote ${shown}`)
  } catch (error) {
    buildLogger("hamur").warn(
      `--trace: ${shown} was not written (${error instanceof Error ? error.message : String(error)})`,
    )
  }
}

export const build = defineCommand({
  usage:
    "hamur build [root] [--preset <id>] [--dotenv <file>] [--mode <name>] [--typecheck] [--analyze[=text|html|json]] [--insights <reports.json>] [--force] [--trace] [--docker] [--archive] [--watch] [--routes <patterns>] [--check-links] [--debug]",
  positional: "root",
  loadsConfig: true,
  profiles: true,
  options: buildOptions,
  run: (ctx) => buildWith(ctx),
})

const { docker: _docker, ...generateBaseOptions } = buildOptions
const generateOptions = { ...generateBaseOptions, ...generateOnlyOptions } as const

export const generate = defineCommand({
  usage:
    "hamur generate [root] [--preset <id>] [--dotenv <file>] [--mode <name>] [--typecheck] [--analyze[=text|html|json]] [--insights <reports.json>] [--force] [--trace] [--archive] [--watch] [--routes <patterns>] [--debug-prerender] [--debug]",
  positional: "root",
  loadsConfig: true,
  profiles: true,
  options: generateOptions,
  run: (ctx) => buildWith(ctx, {}, true),
})
