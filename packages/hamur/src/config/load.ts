import { stat } from "node:fs/promises"
import { basename, dirname, extname, join, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { generatePreset, getPreset, loadPreset, runtimeName, selectPreset } from "../presets/index.ts"
import { openAPIPaths, type OpenAPIConfig } from "../shared/openapi-config.ts"
import { isPlainObject, merge } from "../shared/merge.ts"
import { cdnURLOf } from "../shared/public-url.ts"
import { finiteRouteRule } from "../shared/route-rules.ts"
import { resolveGraphQL } from "./graphql.ts"
import {
  allowsInlineStyles,
  createDefaults,
  hashPagesNeedSri,
  resolveClientReports,
  resolveCsp,
  resolveHealth,
  resolveMaintenance,
  resolveSri,
  resolveMetrics,
  resolveLogOtlp,
  resolveETag,
  resolveCompress,
  resolvePubsub,
  resolveSyncedState,
  resolveOriginCheck,
  resolveRequestLog,
  resolveSecurityHeaders,
  resolveTracing,
} from "./defaults.ts"
import { detectFramework } from "./detect.ts"
import { assertMode, loadDotenv, loadModeDotenv, resetDotenv } from "./dotenv.ts"
import { buildLogger, readLogEnv, setBuildLogLevel, type LogLevel } from "../log/index.ts"
import { show } from "./checks.ts"
import { recordExplicit } from "./explicit.ts"
import { ConfigError, formatLog, shownPath, type LogPosition } from "./errors.ts"
import { CONFIG_FILE_NAMES } from "./file-names.ts"
import { loadRedirects } from "./redirects.ts"
import { assign, parseAssignment, readRcFiles, valueAt, type Assignment, type RcFile } from "./rc.ts"
import type { ConfigContext, HamurConfig, Layer, ResolvedConfig } from "./types.ts"
import type { HamurModule } from "../kit/module.ts"
import { buildTree, configValue, removedKeyProblems } from "./tree.ts"
import { configSource, type ConfigSource } from "./use.ts"
import { registerConfigFiles } from "./config-file.ts"
import { spaLoaderElement } from "../shared/spa-loader.ts"
import { defaultRootId } from "../shared/app-id.ts"
import { siteBase } from "../shared/site.ts"
import { withDriverPaths } from "../storage/built-in.ts"
import {
  CONFIG_KEYS,
  configWarnings,
  moveExperimentalKeys,
  normalizePath,
  unknownHookWarnings,
  validateConfig,
} from "./validate.ts"
import { EXPERIMENTAL_CONFIG, sectionProblems } from "./schema.ts"
import { readImportSources } from "./imports.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

/** `--config`, `--set` and `--log-level`, the options of every command that loads the config. */
export interface ConfigFlags {
  /** `--config <file>`: resolved from `rootDir` and loaded in place of `hamur.config.*`. */
  configFile?: string
  /** `--set <key>=<value>`, each as written; they win over the config file, its layers and the rc files. */
  set?: string[]
  /** `--log-level`: the build logger's level over `HAMUR_LOG_LEVEL` and the `logLevel` key. */
  logLevel?: LogLevel | "silent"
  /** `--debug`: every `debug` kind on, and the level stays the one `--debug` set. */
  debug?: boolean
  /** The CLI command that loads the config, the `command` of the config context; unset from code. */
  command?: string
}

export interface LoadConfigOptions extends ConfigFlags {
  rootDir?: string
  dev?: boolean
  dotenv?: string
  /** `--mode`: reads `.env.<mode>` and `.env.<mode>.local` from `rootDir`. */
  mode?: string
  overrides?: HamurConfig
  /** `hamur generate`: an unset `--preset` becomes the variant that prerenders for the selected preset (`generatePreset`). */
  generate?: boolean
  /** `false` skips the rc files: `hamur warm` reads no developer settings. */
  rc?: boolean
  /**
   * Runs after resolving and before the config is frozen; the `config:resolved` hook is called here. `userKeys` are the top-level
   * keys the config files set. It returns the hook names the loaded modules declare, which `hooks` is then checked against too; without it
   * the modules are not loaded, so `hooks` names are not checked.
   */
  onResolved?: (config: ResolvedConfig, info: { userKeys: string[] }) => void | string[] | Promise<void | string[]>
}

export async function findConfigFile(rootDir: string): Promise<string | undefined> {
  for (const name of CONFIG_FILE_NAMES) {
    const file = join(rootDir, name)
    if (await Bun.file(file).exists()) return file
  }
  return undefined
}

const CONFIG_EXTENSIONS = [".ts", ".js", ".mjs"]

/** The config file of `rootDir`: `configFile` resolved from it, else the first of `CONFIG_FILE_NAMES`. */
export async function configFileOf(rootDir: string, configFile?: string): Promise<string | undefined> {
  if (configFile === undefined) return findConfigFile(rootDir)
  if (!CONFIG_EXTENSIONS.includes(extname(configFile)))
    throw new ConfigError("HAMUR_E0008", diagnostic("HAMUR_E0008", { configFile: JSON.stringify(configFile) }))
  const file = resolve(rootDir, configFile)
  if (!(await stat(file).catch(() => undefined))?.isFile())
    throw new ConfigError("HAMUR_E0009", diagnostic("HAMUR_E0009", { file }))
  return file
}

interface SetEntry extends Assignment {
  raw: string
}

const FIXED_BY_SET: Record<string, string> = {
  rootDir: "rootDir is the [root] argument",
  dev: "dev is set by the command",
}

function parseSet(raw: string): SetEntry {
  if (!raw.includes("=")) throw new ConfigError("HAMUR_E0010", diagnostic("HAMUR_E0010", { raw: JSON.stringify(raw) }))
  const parsed = parseAssignment(raw)
  if (typeof parsed === "string") throw new ConfigError("HAMUR_E0011", diagnostic("HAMUR_E0011", { raw, parsed }))
  const first = parsed.path[0]!
  if (first === "use") throw new ConfigError("HAMUR_E0264", diagnostic("HAMUR_E0264", {}))
  if (Object.hasOwn(FIXED_BY_SET, first))
    throw new ConfigError("HAMUR_E0013", diagnostic("HAMUR_E0013", { first, FIXED_BY_SET: FIXED_BY_SET[first] }))
  return { ...parsed, raw }
}

/** The `--set` values as one source; an append adds to the array the lower sources hold at its path. */
function setSource(entries: SetEntry[], lower: HamurConfig): HamurConfig | undefined {
  if (!entries.length) return undefined
  const source: Record<string, unknown> = {}
  for (const entry of entries) assign(source, entry, entry.append ? valueAt(lower, entry.path) : undefined)
  return source as HamurConfig
}

/** A check's line names the `--set` or rc line its key came from; `higher` are the sources above the rc files. */
function withSource(line: string, sets: SetEntry[], rcFiles: RcFile[], higher: Array<HamurConfig | undefined>): string {
  const key = /^\S+/.exec(line)?.[0] ?? ""
  const touches = (entry: Assignment) => {
    if (entry.key === key || entry.key.startsWith(key + ".")) return true
    return (
      key.startsWith(entry.key + ".") && valueAt(entry.value, key.slice(entry.key.length + 1).split(".")) !== undefined
    )
  }
  const set = sets.findLast(touches)
  if (set) return "--set " + set.raw + ": " + line
  const above = [...higher]
  for (const rc of rcFiles) {
    const entry = rc.entries.findLast(touches)
    if (entry && !above.some((source) => valueAt(source, entry.path) !== undefined))
      return line + ", from " + entry.shown + ":" + entry.line
    above.push(rc.config)
  }
  return line
}

function resolveDebug(value: HamurConfig["debug"], flag: boolean): ResolvedConfig["debug"] {
  if (flag || value === true) return { hooks: true, templates: true, modules: true }
  const kinds: Record<string, unknown> = isPlainObject(value) ? value : {}
  return { hooks: kinds.hooks === true, templates: kinds.templates === true, modules: kinds.modules === true }
}

type Logged = { message: string; position?: LogPosition | null }

function describeLoadFailure(error: unknown, file: string, rootDir: string): string {
  if (error instanceof AggregateError && error.errors.length)
    return error.errors.map((entry) => formatLog(rootDir, entry as Logged)).join("\n")
  if (!(error instanceof Error)) return String(error)
  if ((error as Partial<Logged>).position) return formatLog(rootDir, error)
  const failure = error
  const stack = failure.stack ?? ""
  const start = stack.indexOf(`${file}:`)
  const at = start >= 0 ? /^\d+:\d+/.exec(stack.slice(start + file.length + 1))?.[0] : undefined
  return at ? `${failure.message}\n  at ${shownPath(rootDir, file)}:${at}` : failure.message
}

async function readConfigFile(file: string, rootDir: string): Promise<ConfigSource> {
  let mod: { default?: unknown }
  try {
    mod = await import(pathToFileURL(file).href)
  } catch (error) {
    throw new ConfigError(
      "HAMUR_E0014",
      diagnostic("HAMUR_E0014", {
        basename: basename(file),
        describeLoadFailure: describeLoadFailure(error, file, rootDir),
      }),
    )
  }
  await readImportSources(file)
  const value = mod.default
  if (value === undefined) return {}
  const source = configSource(value)
  if (source !== undefined) return source
  throw new ConfigError("HAMUR_E0015", diagnostic("HAMUR_E0015", { basename: basename(file), what: exported(value) }))
}

const exported = (value: unknown): string =>
  isPlainObject(value)
    ? "an object"
    : typeof value === "function"
      ? "a function that defineConfig did not make"
      : Array.isArray(value)
        ? "an array"
        : value === null
          ? "null"
          : "a " + typeof value

const OUTPUT_DIR_BY_MODE =
  "outputDir depends on mode; hamur preview reads hamur.json from outputDir before it knows the mode"

/** The app's config for `context`; a function is called a second time with `mode: "production"`, whose `outputDir` must be the same. */
async function appConfig(
  source: ConfigSource,
  context: ConfigContext,
  file: string | undefined,
  problems: string[],
): Promise<HamurConfig> {
  const config = await configValue(source, context)
  if (!isPlainObject(config)) {
    problems.push(`defineConfig's function must return a config object (got ${show(config)})`)
    return {}
  }
  if (typeof source === "function" && context.mode !== "production") {
    const production = await configValue(source, { ...context, mode: "production" })
    if (
      JSON.stringify(config.outputDir) !== JSON.stringify(isPlainObject(production) ? production.outputDir : undefined)
    )
      problems.push(OUTPUT_DIR_BY_MODE)
  }
  return file ? withDriverPaths(config, dirname(file)) : config
}

/** A config source without `use`, which the tree reads, not the merge. */
function withoutUse(config: HamurConfig | undefined): HamurConfig | undefined {
  if (!config || !Object.hasOwn(config, "use")) return config
  const rest = { ...config }
  delete rest.use
  return rest
}

/** The keys a layer's config sets for itself, not for the app. */
const LAYER_ONLY = ["name", "use", "rootDir", "srcDir", "serverDir", "publicDir", "buildDir", "outputDir", "cacheDir"]

function layerShared(config: HamurConfig): HamurConfig {
  const shared: Record<string, unknown> = { ...config }
  for (const key of LAYER_ONLY) delete shared[key]
  return shared as HamurConfig
}

async function directoryProblem(path: string): Promise<boolean> {
  return !(await stat(path).catch(() => undefined))?.isDirectory()
}

function deepFreeze<T>(value: T): T {
  if (value === null || typeof value !== "object" || Object.isFrozen(value)) return value
  if (Object.getPrototypeOf(value) !== Object.prototype && !Array.isArray(value)) return value
  Object.freeze(value)
  for (const child of Object.values(value)) deepFreeze(child)
  return value
}

function resolveOpenAPI(value: boolean | OpenAPIConfig | undefined): ResolvedConfig["server"]["openapi"] {
  if (value === false || value === undefined) return false
  const config = value === true ? {} : value
  return { ...config, ...openAPIPaths(config), prerender: config.prerender ?? false }
}

/** A config read and resolved, not frozen yet: its modules may still change it. */
export interface OpenConfig {
  config: ResolvedConfig
  /** Runs `onResolved` on the config, then freezes it. Called once. */
  finish(onResolved?: LoadConfigOptions["onResolved"]): Promise<ResolvedConfig>
}

export async function loadConfig({ onResolved, ...options }: LoadConfigOptions = {}): Promise<ResolvedConfig> {
  return (await openConfig(options)).finish(onResolved)
}

export async function openConfig(options: Omit<LoadConfigOptions, "onResolved"> = {}): Promise<OpenConfig> {
  registerConfigFiles()
  const rootDir = resolve(options.rootDir ?? process.cwd())
  const rootInfo = await stat(rootDir).catch(() => undefined)
  if (!rootInfo) throw new ConfigError("HAMUR_E0016", diagnostic("HAMUR_E0016", { rootDir }))
  if (!rootInfo.isDirectory()) throw new ConfigError("HAMUR_E0017", diagnostic("HAMUR_E0017", { rootDir }))
  resetDotenv()
  if (options.mode !== undefined) {
    assertMode(options.mode)
    await loadModeDotenv(rootDir, options.mode)
  }
  if (options.dotenv) await loadDotenv(resolve(rootDir, options.dotenv))

  const sets = (options.set ?? []).map(parseSet)
  const file = await configFileOf(rootDir, options.configFile)
  const source = file ? await readConfigFile(file, rootDir) : {}
  const rcFiles = options.rc === false ? [] : await readRcFiles(rootDir)
  const dev = options.dev ?? false
  const mode = options.mode ?? (dev ? "development" : "production")
  const context: ConfigContext = { mode, command: options.command, dev, test: process.env.NODE_ENV === "test" }
  const problems: string[] = []
  const userConfig = await appConfig(source, context, file, problems)
  const overrides = withDriverPaths(options.overrides, rootDir)
  problems.push(...removedKeyProblems(overrides, "overrides: ").filter((line) => !line.startsWith("overrides: dev ")))
  const tree = await buildTree({ rootDir, context, problems, app: userConfig, overrides, ...(file ? { file } : {}) })
  const moduleNames = new Set(tree.modules.flatMap((use) => (use["~use"] as HamurModule).meta?.name ?? []))
  for (const entry of sets)
    if (moduleNames.has(entry.path[0]!) && !(CONFIG_KEYS as readonly string[]).includes(entry.path[0]!))
      throw new ConfigError("HAMUR_E0264", diagnostic("HAMUR_E0264", {}))
  const overridden = withoutUse(overrides)
  const below = [
    withoutUse(userConfig),
    ...tree.layers.map((layer) => layerShared(layer.config)),
    ...rcFiles.map((rc) => rc.config),
  ]
  const defaults = createDefaults(dev)
  const fromSet = setSource(sets, merge<HamurConfig>(overridden, ...below, defaults))
  const sources = [overridden, fromSet, ...below]
  const merged = merge<HamurConfig>(...sources, defaults)
  const root = resolve(rootDir, merged.rootDir ?? ".")
  const srcDir = resolve(root, merged.srcDir ?? "app")
  const aboveRc = sources.slice(0, sources.length - rcFiles.length)
  const given = merge<HamurConfig>(...sources)
  const movedWarnings = moveExperimentalKeys(merged, given)
  if (merged.app?.hydrate === "islands" && given.islands === undefined && given.experimental?.islands === undefined)
    merged.islands = true
  problems.push(
    ...[...removedKeyProblems(fromSet), ...validateConfig(merged)].map((line) =>
      withSource(line, sets, rcFiles, aboveRc),
    ),
  )
  if (merged.srcDir !== undefined && (await directoryProblem(srcDir))) problems.push(`srcDir does not exist: ${srcDir}`)
  if (!problems.length) {
    for (const [index, entry] of (merged.devServer?.handlers ?? []).entries()) {
      if (!(await stat(resolve(root, entry.handler)).catch(() => undefined))?.isFile())
        problems.push(`devServer.handlers[${index}].handler ${JSON.stringify(entry.handler)} does not exist`)
    }
  }
  const invalid = (lines: string[]) =>
    new ConfigError(
      "HAMUR_E0018",
      diagnostic("HAMUR_E0018", {
        file: file ? basename(file) : "overrides",
        problems: lines.map((line) => `  ${line}`).join("\n"),
      }),
    )
  if (problems.length) throw invalid(problems)
  const keyLevel =
    !options.debug &&
    readLogEnv(process.env).level === undefined &&
    sources.some((source) => source?.logLevel !== undefined)
      ? merged.logLevel
      : undefined
  const level = options.logLevel ?? keyLevel
  if (level !== undefined) setBuildLogLevel(level)
  const log = buildLogger("hamur")
  if (file) log.debug("Config loaded", { file: shownPath(rootDir, file) })
  else log.debug("No config file", { rootDir })
  for (const warning of [...movedWarnings, ...configWarnings(merged)]) log.warn(warning)
  const lowerHosts = (hosts: string[] | true) => (hosts === true ? true : hosts.map((entry) => entry.toLowerCase()))
  merged.devServer = {
    ...merged.devServer!,
    open: merged.devServer!.open === true ? "/" : merged.devServer!.open || false,
    allowedHosts: lowerHosts(merged.devServer!.allowedHosts!),
  }
  // iterations is filled after the check, which tells a configured count under argon2id from the default
  merged.server = {
    ...merged.server!,
    allowedHosts: lowerHosts(merged.server!.allowedHosts!),
    passwordHash: { iterations: 600000, ...merged.server!.passwordHash },
  }
  const cache = merged.server!.cache!
  const cacheDefaults = cache.defaults!
  // the defaults reach the server entry as JSON, where `Infinity` would become `null`; `0` waits as long
  if (cacheDefaults.maxResolveTime === Infinity)
    merged.server = { ...merged.server!, cache: { ...cache, defaults: { ...cacheDefaults, maxResolveTime: 0 } } }
  merged.routeRules = Object.fromEntries(
    Object.entries(merged.routeRules ?? {}).map(([pattern, rule]) => [pattern, finiteRouteRule(rule)]),
  )
  // `app.scripts: false` is the rule `scripts: false` on every path, so the adapters read one signal (route.meta.scripts)
  const everywhere = merged.routeRules["/**"]
  if (merged.app?.scripts === false) {
    if (!Array.isArray(everywhere)) merged.routeRules["/**"] = { ...everywhere, scripts: false }
    else if (everywhere[0] && everywhere[0].when === undefined)
      merged.routeRules["/**"] = [{ ...everywhere[0], scripts: false }, ...everywhere.slice(1)]
  }
  merged.app = {
    ...merged.app!,
    baseURL: normalizePath(merged.app!.baseURL!),
    buildAssetsDir: normalizePath(merged.app!.buildAssetsDir!),
    cdnURL: cdnURLOf(merged.app!.cdnURL) ?? "",
    linkProtocols: merged.app!.linkProtocols!.map((scheme) => scheme.toLowerCase()),
  }
  const configuredMeta = merge<HamurConfig>(...sources).app?.head?.meta
  if (configuredMeta && merged.app?.head) {
    merged.app.head = { ...merged.app.head, meta: [...(defaults.app?.head?.meta ?? []), ...configuredMeta] }
  }
  if (typeof merged.app?.head?.titleTemplate === "function") {
    throw new ConfigError("HAMUR_E0019", diagnostic("HAMUR_E0019", {}))
  }
  for (const platform of ["vercel", "netlify"] as const) {
    const section = (merged as Record<string, unknown>)[platform]
    if (!isPlainObject(section) || !isPlainObject(section.functions))
      throw new ConfigError(
        "HAMUR_E0020",
        diagnostic("HAMUR_E0020", { option: `${platform}.functions`, expected: "an object", got: "" }),
      )
    if (!isPlainObject(section.config))
      throw new ConfigError(
        "HAMUR_E0020",
        diagnostic("HAMUR_E0020", { option: `${platform}.config`, expected: "an object", got: "" }),
      )
    if (section.config.images !== undefined && !isPlainObject(section.config.images))
      throw new ConfigError(
        "HAMUR_E0020",
        diagnostic("HAMUR_E0020", { option: `${platform}.config.images`, expected: "an object", got: "" }),
      )
  }
  const runtime = merged.vercel!.runtime
  if (runtime !== "node" && runtime !== "bun" && runtime !== "edge")
    throw new ConfigError(
      "HAMUR_E0020",
      diagnostic("HAMUR_E0020", {
        option: "vercel.runtime",
        expected: '"node", "bun" or "edge"',
        got: ` (got ${JSON.stringify(runtime)})`,
      }),
    )
  if (merged.netlify!.edge !== undefined && typeof merged.netlify!.edge !== "boolean")
    throw new ConfigError(
      "HAMUR_E0020",
      diagnostic("HAMUR_E0020", {
        option: "netlify.edge",
        expected: "a boolean",
        got: ` (got ${JSON.stringify(merged.netlify!.edge)})`,
      }),
    )
  const layers = tree.layers.map(({ config, root: layerRoot }): Layer => ({
    ...(config.name !== undefined ? { name: config.name } : {}),
    rootDir: layerRoot,
    srcDir: resolve(layerRoot, config.srcDir ?? "app"),
    serverDir: resolve(layerRoot, config.serverDir ?? "server"),
    publicDir: resolve(layerRoot, config.publicDir ?? "public"),
  }))
  const absolute = (value: string | undefined, fallback: string) => resolve(root, value ?? fallback)

  const framework = merged.framework ?? (await detectFramework(root))
  // the validation above had no framework to compare experimental.islandLibraries with
  if (merged.framework === undefined) {
    const late: string[] = []
    sectionProblems("experimental", EXPERIMENTAL_CONFIG, merged.experimental, { framework }, late)
    if (late.length) throw invalid(late.map((line) => withSource(line, sets, rcFiles, aboveRc)))
  }
  const libraries: unknown[] = Array.isArray(merged.experimental?.islandLibraries)
    ? merged.experimental.islandLibraries
    : []
  if (merged.experimental?.svelteAsync && framework !== "svelte" && !libraries.includes("svelte"))
    throw new ConfigError("HAMUR_E0021", diagnostic("HAMUR_E0021", { framework }))
  if (merged.experimental?.reactCompiler && framework !== "react" && !libraries.includes("react"))
    throw new ConfigError("HAMUR_E0022", diagnostic("HAMUR_E0022", { framework }))
  if (merge<HamurConfig>(...sources).react !== undefined && framework !== "react")
    throw new ConfigError("HAMUR_E0023", diagnostic("HAMUR_E0023", { framework }))
  if (framework === "html" && merged.app?.keepalive) log.warn(diagnostic("HAMUR_W0197", diagnostic("HAMUR_W0197", {})))

  const clientReports = resolveClientReports(merged.server?.clientReports)
  if (clientReports && clientReports.traces && !resolveTracing(merged.server?.tracing))
    throw new ConfigError("HAMUR_E0025", diagnostic("HAMUR_E0025", {}))
  const reportPath = clientReports ? clientReports.path : "/_hamur/reports"
  const reportURL = `${merged.app!.baseURL!.replace(/\/+$/, "")}${reportPath.startsWith("/") ? reportPath : `/${reportPath}`}`
  const csp = resolveCsp(merged.server?.csp, reportURL)
  if (merged.build?.sri === false && hashPagesNeedSri(csp))
    throw new ConfigError("HAMUR_E0026", diagnostic("HAMUR_E0026", {}))
  if (merged.build?.inlineStyles && !allowsInlineStyles(csp))
    throw new ConfigError("HAMUR_E0027", diagnostic("HAMUR_E0027", {}))
  const subresources = resolveSri(
    merged.build?.sri,
    merged.app?.crossOrigin ?? (merged.app?.cdnURL && !dev ? "anonymous" : undefined),
    csp,
  )
  const openapi = resolveOpenAPI(merged.server?.openapi)
  const graphql = resolveGraphQL(merged.server?.graphql, {
    dev,
    maxBodySize: merged.server?.maxBodySize ?? 1048576,
    openapiPath: openapi ? openapi.path : undefined,
  })
  const spaTemplate = await readSpaLoadingTemplate(merged.app!.spaLoadingTemplate, root, srcDir)
  const spaLoader = merged.app!.spaLoader!
  const resolved = {
    ...merged,
    rootDir: root,
    srcDir,
    dir: { ...merged.dir!, pages: [merged.dir!.pages!].flat() },
    serverDir: absolute(merged.serverDir, "server"),
    publicDir: absolute(merged.publicDir, "public"),
    buildDir: absolute(merged.buildDir, ".hamur"),
    outputDir: absolute(merged.outputDir, ".output"),
    cacheDir: absolute(merged.cacheDir, "node_modules/.cache/hamur"),
    debug: resolveDebug(merged.debug, options.debug === true),
    rcFiles: rcFiles.map((rc) => rc.file),
    configFile: file ?? null,
    framework,
    preset:
      options.generate && !options.overrides?.preset
        ? generatePreset(await loadPreset(merged.preset || selectPreset(process.env), root))
        : await loadPreset(
            merged.netlify!.edge === true && (!merged.preset || merged.preset === "netlify")
              ? "netlify-edge"
              : merged.preset || selectPreset(process.env),
            root,
          ),
    dev,
    mode,
    layers,
    modules: tree.modules,
    css: [],
    site: siteBase(merged.site, mode),
    app: {
      ...merged.app,
      rootId: merge<HamurConfig>(...sources).app?.rootId ?? defaultRootId(merged.appId!),
      spaLoader: { ...spaLoader, html: spaLoaderElement(spaTemplate, spaLoader.tag!, spaLoader.attrs!, merged.appId) },
      ...(merged.build?.clientBundle === "inline" ? { history: "hash" } : {}),
      crossOrigin: subresources.crossOrigin,
    },
    build: { ...merged.build, sri: subresources.sri },
    server: {
      ...merged.server,
      openapi,
      graphql,
      securityHeaders: resolveSecurityHeaders(merged.server?.securityHeaders, dev),
      originCheck: resolveOriginCheck(merged.server?.originCheck),
      etag: resolveETag(merged.server?.etag),
      compress: resolveCompress(merged.server?.compress),
      pubsub: resolvePubsub(merged.server?.pubsub),
      syncedState: resolveSyncedState(merged.server?.syncedState),
      csp,
      logRedact: [...(merged.server?.logRedact ?? [])],
      logOtlp: resolveLogOtlp(merged.server?.logOtlp),
      requestLog: resolveRequestLog(merged.server?.requestLog),
      tracing: resolveTracing(merged.server?.tracing),
      metrics: resolveMetrics(merged.server?.metrics),
      clientReports,
      health: resolveHealth(merged.server?.health),
      maintenance: resolveMaintenance(merged.server?.maintenance),
    },
  } as ResolvedConfig

  const bundle = resolved.build.clientBundle
  if (bundle === "inline" && (resolved.ssr !== false || (!dev && runtimeName(resolved.preset) !== "static")))
    throw new ConfigError("HAMUR_E0028", diagnostic("HAMUR_E0028", {}))
  const configuredHistory = merge<HamurConfig>(...sources).app?.history
  if (bundle === "inline" && configuredHistory !== undefined && configuredHistory !== "hash")
    throw new ConfigError("HAMUR_E0029", diagnostic("HAMUR_E0029", {}))
  if (bundle !== "split" && resolved.app.routeDiscovery === "lazy")
    throw new ConfigError("HAMUR_E0030", diagnostic("HAMUR_E0030", { bundle: JSON.stringify(bundle) }))
  if (resolved.experimental.runtimeBaseURL && !getPreset(resolved.preset).serveStatic)
    throw new ConfigError("HAMUR_E0031", diagnostic("HAMUR_E0031", { resolved: JSON.stringify(resolved.preset) }))
  await loadRedirects(resolved)
  recordExplicit(resolved, sources)
  return {
    config: resolved,
    async finish(onResolved) {
      const moduleHooks = await onResolved?.(resolved, {
        userKeys: sources.slice(1).flatMap((source) => Object.keys(source ?? {})),
      })
      if (onResolved)
        for (const warning of unknownHookWarnings(Object.keys(merged.hooks ?? {}), moduleHooks ?? [])) log.warn(warning)
      return deepFreeze(resolved)
    },
  }
}

/** The text of `app.spaLoadingTemplate`, else of `<srcDir>/spa-loading-template.html` when it exists, else `""`. */
async function readSpaLoadingTemplate(
  named: string | false | undefined,
  root: string,
  srcDir: string,
): Promise<string> {
  if (named === false) return ""
  const file = Bun.file(named === undefined ? join(srcDir, "spa-loading-template.html") : resolve(root, named))
  if (await file.exists()) return file.text()
  if (named !== undefined) throw new ConfigError("HAMUR_E0032", diagnostic("HAMUR_E0032", { named }))
  return ""
}
