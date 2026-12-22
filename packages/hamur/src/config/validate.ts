import { diagnostic as linkDiagnostic } from "../shared/diagnostic-link.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { HAMUR_W0262 } from "../shared/diagnostics/config/HAMUR_W0262.ts"
import { HAMUR_W0263 } from "../shared/diagnostics/config/HAMUR_W0263.ts"
import { HAMUR_W2005 } from "../shared/diagnostics/server/HAMUR_W2005.ts"
import { suggest } from "../shared/suggest.ts"
import type { HamurHooks } from "../build/context.ts"
import type { HamurConfig, RouteRuleKey, StorageMount } from "./types.ts"
import { importName } from "./imports.ts"
import { corsRuleProblems, ROUTE_RULE_CHECKS } from "./route-rule-checks.ts"
import { corsPlan, type CorsOptions } from "../shared/cors-plan.ts"
import { BUILTIN_CACHE_PROFILES, PROFILE_NAME } from "../server/cache-profile.ts"
import { isRedisUrl } from "../server/storage/resp.ts"
import { DRIVER_FUNCTIONS, isStorageMount, mountLayers } from "../storage/built-in.ts"
import { isEnvRef } from "../shared/env-ref.ts"
import { runtimeName } from "../presets/index.ts"
import { cdnURLOf, sourcesAllow } from "../shared/public-url.ts"
import { stripBase } from "../shared/strip-base.ts"
import {
  cachesAnswers,
  compilePattern,
  cookieKeyConflicts,
  hasIsrRule,
  keepsQuery,
  matchRule,
  pathSegments,
  routeRuleKeyProblem,
  splitRuleKey,
  targetParams,
  WHEN_KEYS,
  type RouteRule,
  type RouteRuleTable,
  type RuleEntry,
} from "../shared/route-rules.ts"
import { THEME_NAMES } from "../markdown/highlight/themes.ts"
import { checkBoolean, HEADER_NAME, isInteger, isObject, isRemovedSecret, show } from "./checks.ts"
import {
  APP_CONFIG,
  AUDIT_CONFIG,
  AWS_LAMBDA_CONFIG,
  BUILD_CONFIG,
  BUN_COMPILE_CONFIG,
  closedSectionProblems,
  CLOUDFLARE_CONFIG,
  CLOUDFLARE_PAGES_CONFIG,
  CSP_DIRECTIVE_NAME,
  CSP_DIRECTIVES,
  DEBUG_CONFIG,
  DEV_SERVER_CONFIG,
  DIR_CONFIG,
  EXPERIMENTAL_CONFIG,
  FIREBASE_CONFIG,
  FUTURE_CONFIG,
  GITLAB_PAGES_CONFIG,
  MARKDOWN_CONFIG,
  NODE_CONFIG,
  PRERENDER_CONFIG,
  PUBSUB_KEYS,
  REACT_CONFIG,
  ROUTE_RULE_KEYS,
  SERVER_CONFIG,
  SERVICE_WORKER_CONFIG,
  SKEW_PROTECTION_CONFIG,
  sectionProblems,
  SITE_CONFIG,
  TASKS_CONFIG,
  topLevelProblems,
  TYPESCRIPT_CONFIG,
} from "./schema.ts"

/** The top-level keys of `HamurConfig`; any other key warns, and one that names a module of the tree fails at load. */
export const CONFIG_KEYS = [
  "rootDir",
  "srcDir",
  "dir",
  "serverDir",
  "publicDir",
  "publicAssets",
  "buildDir",
  "outputDir",
  "cacheDir",
  "framework",
  "ssr",
  "dev",
  "app",
  "site",
  "runtimeConfig",
  "routeRules",
  "redirects",
  "use",
  "ignore",
  "ignorePrefix",
  "agentRules",
  "storage",
  "devStorage",
  "server",
  "prerender",
  "build",
  "name",
  "preset",
  "node",
  "vercel",
  "netlify",
  "cloudflare",
  "cloudflarePages",
  "bunCompile",
  "awsLambda",
  "firebase",
  "gitlabPages",
  "scheduledTasks",
  "tasks",
  "devServer",
  "hooks",
  "islands",
  "experimental",
  "future",
  "appId",
  "react",
  "markdown",
  "serviceWorker",
  "skewProtection",
  "audit",
  "typescript",
  "logLevel",
  "debug",
] as const satisfies readonly (keyof HamurConfig)[]

/** Every name of the core's `HamurHooks`; `unknownHookWarnings` checks `hooks` against it and the modules' `meta.hooks`. */
export const HOOK_NAMES = [
  "config:resolved",
  "modules:done",
  "pages:extend",
  "server:extend",
  "templates:extend",
  "prepare:types",
  "build:before",
  "build:client:config",
  "build:server:config",
  "build:done",
  "prerender:routes",
  "prerender:page",
  "prerender:done",
  "dev:ready",
  "ready",
  "build:manifest",
  "build:error",
  "restart",
  "dev:change",
  "markdown:highlight",
  "close",
] as const satisfies readonly (keyof HamurHooks)[]

/** Keys that fail the load, since a config that still sets them expects names nothing imports any more. */
const REMOVED_IMPORT_KEYS = ["imports", "components"]

/** The app config is `runtimeConfig.public`. */
const REMOVED_APP_CONFIG =
  "appConfig: the app config was removed; move its keys under runtimeConfig.public in hamur.config.ts"

function removedImportKeyProblems(config: HamurConfig): string[] {
  const removed = config as Record<string, unknown>
  const problems: string[] = []
  const imports = removed.imports
  if (imports !== undefined) {
    const keys = isObject(imports) ? ["autoImport", "dirs"].filter((key) => imports[key] !== undefined) : []
    for (const key of keys.length ? keys.map((key) => `imports.${key}`) : ["imports"])
      problems.push(`${key} was removed: import each name in the file that uses it`)
  }
  if (removed.components !== undefined)
    problems.push("components was removed: import each component in the file that uses it")
  return problems
}

/** An app's import paths are `package.json` `imports`. */
const REMOVED_ALIAS = 'alias was removed; add the entries to "imports" in package.json ("#name/*": "./path/*")'

/** Global CSS and app plugins are imports in app files. */
const REMOVED_LISTS = [
  { key: "css", message: 'css was removed; import the stylesheet in app/app.<ext> (import "modern-normalize")' },
  {
    key: "plugins",
    message:
      'plugins was removed; put the plugin in app/plugins/ or re-export it there (export { default } from "@acme/analytics/plugin")',
  },
]

/** `useState` and `useAsyncData` take their key from the call. */
const REMOVED_KEYED_COMPOSABLES = "build.keyedComposables was removed; pass the key in the call"

/** The env reaches a config value only through `env("NAME")`. */
const REMOVED_ENV_KEYS = [
  {
    path: "experimental.envExpansion",
    message: 'experimental.envExpansion was removed: write env("NAME") as the value',
  },
  {
    path: "build.envPrefix",
    message:
      "build.envPrefix was removed: declare the variable in app/env.ts with public: true and static: true, and read import.meta.env.<NAME>",
  },
]

/** Each `{ runtimeConfig: "<key>" }` option of the config, by its path; `runtimeConfig` holds the app's own values. */
function removedSecretProblems(config: HamurConfig): string[] {
  const problems: string[] = []
  const seen = new WeakSet<object>()
  const walk = (value: unknown, path: string): void => {
    if (isRemovedSecret(value)) return void problems.push(`${path}: { runtimeConfig } was removed; write env("NAME")`)
    if (typeof value !== "object" || value === null || seen.has(value)) return
    seen.add(value)
    if (Array.isArray(value)) value.forEach((item, index) => walk(item, `${path}[${index}]`))
    else if (isObject(value))
      for (const [key, item] of Object.entries(value))
        walk(item, /^[A-Za-z_$][\w$]*$/.test(key) ? `${path}.${key}` : `${path}[${JSON.stringify(key)}]`)
  }
  for (const [key, value] of Object.entries(config as Record<string, unknown>))
    if (key !== "runtimeConfig" && key !== "appConfig") walk(value, key)
  return problems
}

function removedEnvProblems(config: HamurConfig): string[] {
  const at = (path: string): unknown =>
    path.split(".").reduce<unknown>((value, key) => (isObject(value) ? value[key] : undefined), config)
  return [
    ...REMOVED_ENV_KEYS.filter(({ path }) => at(path) !== undefined).map(({ message }) => message),
    ...removedSecretProblems(config),
  ]
}

/** What a mount that is not a `hamur/storage` call is written as now. */
function removedMountProblem(at: string, mount: unknown): string {
  const driver = isObject(mount) ? mount.driver : undefined
  if (typeof driver !== "string" || driver === "")
    return `${at} must be a storage driver call such as memory() from "hamur/storage" (got ${show(mount)})`
  const call = Object.hasOwn(DRIVER_FUNCTIONS, driver)
    ? `${DRIVER_FUNCTIONS[driver]}({ … }) from "hamur/storage"`
    : driver === "db"
      ? `dbStorage({ … }) from "@hamur/db/storage"`
      : `defineStorageDriver({ driver: ${JSON.stringify(driver)}, presets: [ … ] })({ … }) from "hamur/storage"`
  return `${at}: { driver: ${JSON.stringify(driver)} } was removed; write ${call}`
}

/** Each overlay layer, at any depth, is a mount call without `encrypt`, which goes on the mount. */
function layerProblems(at: string, mount: StorageMount, path = ""): string[] {
  return mountLayers(mount).flatMap((layer, index) => {
    const id = path ? `${path}.${index + 1}` : String(index + 1)
    if (!isStorageMount(layer)) return [removedMountProblem(`${at} layer ${id}`, layer)]
    const encrypt =
      isObject(layer.options) && Object.hasOwn(layer.options, "encrypt")
        ? [`${at} layer ${id}: encrypt goes on the mount, not on a layer`]
        : []
    return [...encrypt, ...layerProblems(at, layer, id)]
  })
}

/** Each `storage` and `devStorage` mount, its overlay layers included, that is not a `hamur/storage` call; run again after modules, which may add mounts. */
export function mountShapeProblems(config: { storage?: unknown; devStorage?: unknown }): string[] {
  return (["storage", "devStorage"] as const).flatMap((key) => {
    const mounts = config[key]
    if (!isObject(mounts)) return []
    return Object.entries(mounts).flatMap(([name, mount]) =>
      isStorageMount(mount) ? layerProblems(`${key}.${name}`, mount) : [removedMountProblem(`${key}.${name}`, mount)],
    )
  })
}

/** What `app.hydrate: "islands"` needs of the other keys; run again after modules, which may set it. */
export function hydrateProblems(config: { app: { hydrate?: unknown }; islands?: unknown; ssr?: unknown }): string[] {
  if (config.app.hydrate !== "islands") return []
  return [
    ...(config.islands === false ? ['app.hydrate: "islands" needs islands, but islands is false'] : []),
    ...(config.ssr === false || config.ssr === "data-only"
      ? [`app.hydrate: "islands" needs ssr, but ssr is ${show(config.ssr)}`]
      : []),
  ]
}

/** Keys that were once config and now only log: `path` is the dotted key, `message` the line after `[hamur] `. */
const REMOVED_KEYS = [{ path: "build.target", message: "build.target was removed: Bun.build has no language level" }]

/** The keys of `HamurConfig.future`; a flag comes in with its first reader. */
const FUTURE_KEYS = Object.keys(FUTURE_CONFIG) as (keyof typeof FUTURE_CONFIG)[]

/** The keys of `HamurConfig.experimental`. */
const EXPERIMENTAL_KEYS = Object.keys(EXPERIMENTAL_CONFIG) as (keyof typeof EXPERIMENTAL_CONFIG)[]

/** Keys that graduated: the key under `experimental` and the key that took its place. The old name still loads for one minor release. */
export const EXPERIMENTAL_MOVED: Readonly<Record<string, string>> = {
  islands: "islands",
  offlineRetry: "app.offlineRetry",
}

/** Keys that were removed: the key under `experimental`, then the version that removed it and what replaces it. */
export const EXPERIMENTAL_REMOVED: Readonly<Record<string, { version: string; replacement: string }>> = {}

/** The problems of `site`. */
function siteProblems(config: HamurConfig): string[] {
  const problems: string[] = []
  closedSectionProblems("site", SITE_CONFIG, config.site, config as Record<string, unknown>, problems)
  return problems
}

/** The keys `parseMarkdown` and the build read; later keys are checked by the items that build them. */
function markdownProblems(value: unknown, config: HamurConfig, problems: string[]): void {
  if (value === undefined) return
  if (!isObject(value)) return void problems.push(`markdown must be an object (got ${show(value)})`)
  sectionProblems("markdown", MARKDOWN_CONFIG, value, config as Record<string, unknown>, problems)
  for (const key of ["remarkPlugins", "rehypePlugins"]) {
    const entries = value[key]
    if (entries === undefined) continue
    if (!Array.isArray(entries)) {
      problems.push(`markdown.${key} must be an array (got ${show(entries)})`)
      continue
    }
    entries.forEach((entry: unknown, index) => {
      const attacher = Array.isArray(entry) && entry.length >= 1 ? entry[0] : entry
      if (typeof attacher === "string")
        problems.push(
          `markdown.${key}[${index}] is ${JSON.stringify(attacher)}, a string; import the plugin and list it: import ${importName(attacher)} from ${JSON.stringify(attacher)}`,
        )
      else if (typeof attacher !== "function")
        problems.push(
          `markdown.${key}[${index}] must be an imported plugin or [plugin, ...options] (got ${show(entry)})`,
        )
    })
  }
  highlightProblems(value.highlight, problems)
  const toc = value.toc
  if (toc === undefined || toc === false) return
  if (!isObject(toc))
    return void problems.push(`markdown.toc must be false or { depth?, searchDepth? } (got ${show(toc)})`)
  const depth = toc.depth
  const range =
    Array.isArray(depth) && depth.length === 2 && depth.every((n) => isInteger(n)) ? (depth as number[]) : undefined
  if (depth !== undefined && !(range && 1 <= range[0]! && range[0]! <= range[1]! && range[1]! <= 6)) {
    problems.push(
      `markdown.toc.depth must be [from, to] with 1 <= from <= to <= 6 (got ${Array.isArray(depth) ? `[${depth.map(show).join(", ")}]` : show(depth)})`,
    )
  }
  if (toc.searchDepth !== undefined && !(isInteger(toc.searchDepth) && toc.searchDepth >= 0))
    problems.push(`markdown.toc.searchDepth must be an integer, 0 or more (got ${show(toc.searchDepth)})`)
}

/** `markdown.highlight` is `false` or `{ langs?, excludeLangs?, theme? }`, each list naming tokenizer languages or their aliases and the theme two shipped theme names. */
function highlightProblems(value: unknown, problems: string[]): void {
  if (value === undefined || value === false) return
  if (!isObject(value))
    return void problems.push(
      `markdown.highlight must be false or { langs?, excludeLangs?, theme? } (got ${show(value)})`,
    )
  for (const key of Object.keys(value))
    if (key !== "langs" && key !== "excludeLangs" && key !== "theme")
      problems.push(`markdown.highlight.${key} is not an option`)
  for (const key of ["langs", "excludeLangs"]) {
    const entries = value[key]
    if (entries === undefined) continue
    if (!Array.isArray(entries)) {
      problems.push(`markdown.highlight.${key} must be an array of language names (got ${show(entries)})`)
      continue
    }
    entries.forEach((entry: unknown, index) => {
      if (typeof entry !== "string")
        problems.push(`markdown.highlight.${key}[${index}] must be a language name (got ${show(entry)})`)
    })
  }
  const theme = value.theme
  if (theme === undefined) return
  if (!isObject(theme))
    return void problems.push(`markdown.highlight.theme must be { light, dark? } (got ${show(theme)})`)
  for (const key of Object.keys(theme))
    if (key !== "light" && key !== "dark") problems.push(`markdown.highlight.theme.${key} is not an option`)
  for (const key of ["light", "dark"]) {
    const name = theme[key]
    if (name === undefined && key === "dark") continue
    if (typeof name !== "string" || !THEME_NAMES.includes(name))
      problems.push(`markdown.highlight.theme.${key} ${show(name)} is not a theme (have: ${THEME_NAMES.join(", ")})`)
  }
}

/** Type and enum problems of the merged config, one line each. Defaults are valid, so a line always names a user value. */
export function validateConfig(config: HamurConfig): string[] {
  const problems: string[] = [
    ...removedImportKeyProblems(config),
    ...((config as Record<string, unknown>).appConfig !== undefined ? [REMOVED_APP_CONFIG] : []),
    ...((config as Record<string, unknown>).alias !== undefined ? [REMOVED_ALIAS] : []),
    ...REMOVED_LISTS.filter(({ key }) => (config as Record<string, unknown>)[key] !== undefined).map(
      ({ message }) => message,
    ),
    ...((config.build as Record<string, unknown> | undefined)?.keyedComposables !== undefined
      ? [REMOVED_KEYED_COMPOSABLES]
      : []),
    ...removedEnvProblems(config),
    ...siteProblems(config),
  ]
  const at = (path: string): unknown =>
    path.split(".").reduce<unknown>((value, key) => (isObject(value) ? value[key] : undefined), config)

  topLevelProblems("agentRules", config as Record<string, unknown>, problems)
  topLevelProblems("ssr", config as Record<string, unknown>, problems)
  sectionProblems("build", BUILD_CONFIG, config.build, config as Record<string, unknown>, problems)
  sectionProblems("server", SERVER_CONFIG, config.server, config as Record<string, unknown>, problems)
  // the schema reaches the client entry, so the checks that need a src/server module stay here
  const pubsub = at("server.pubsub")
  if (
    isObject(pubsub) &&
    Object.keys(pubsub).every((key) => PUBSUB_KEYS.includes(key)) &&
    pubsub.url !== undefined &&
    !isRedisUrl(pubsub.url)
  )
    problems.push("server.pubsub.url must be a redis:// or rediss:// URL")
  problems.push(...cacheConfigProblems(at("server.cache")))
  const dir = at("dir")
  if (dir !== undefined && !isObject(dir))
    problems.push(`dir must be an object { pages?, layouts?, middleware? } (got ${show(dir)})`)
  else closedSectionProblems("dir", DIR_CONFIG, dir, config as Record<string, unknown>, problems)
  topLevelProblems("cacheDir", config as Record<string, unknown>, problems)

  for (const key of ["storage", "devStorage"]) {
    const mounts = at(key)
    if (isObject(mounts)) {
      for (const name of Object.keys(mounts))
        if (name.startsWith("assets:"))
          problems.push(
            `${key} mount ${JSON.stringify(name)}: names starting with assets: are server assets (addServerAssets)`,
          )
      for (const [name, mount] of Object.entries(mounts)) {
        const options = isStorageMount(mount) && isObject(mount.options) ? mount.options : {}
        if (Object.hasOwn(options, "encrypt") && !isEnvRef(options.encrypt) && !isRemovedSecret(options.encrypt)) {
          problems.push(
            `${key}.${name}.encrypt must be env("NAME"); a key in the config file ends up in the repository`,
          )
        }
      }
    }
  }
  problems.push(...mountShapeProblems({ storage: at("storage"), devStorage: at("devStorage") }))

  topLevelProblems("logLevel", config as Record<string, unknown>, problems)
  const debug = at("debug")
  if (isObject(debug)) closedSectionProblems("debug", DEBUG_CONFIG, debug, config as Record<string, unknown>, problems)
  else if (debug !== undefined && typeof debug !== "boolean")
    problems.push(`debug must be a boolean or { hooks?, templates?, modules? } (got ${show(debug)})`)
  sectionProblems("devServer", DEV_SERVER_CONFIG, config.devServer, config as Record<string, unknown>, problems)
  const tasks = at("tasks")
  if (tasks !== undefined && !isObject(tasks))
    problems.push(`tasks must be an object { http?, runOnStart?, queue? } (got ${show(tasks)})`)
  else closedSectionProblems("tasks", TASKS_CONFIG, tasks, config as Record<string, unknown>, problems)

  const node = at("node")
  if (node !== undefined && !isObject(node)) problems.push(`node must be an object (got ${show(node)})`)
  const cloudflare = at("cloudflare")
  if (cloudflare !== undefined && !isObject(cloudflare))
    problems.push(`cloudflare must be an object (got ${show(cloudflare)})`)
  sectionProblems("cloudflare", CLOUDFLARE_CONFIG, config.cloudflare, config as Record<string, unknown>, problems)
  const cloudflarePages = at("cloudflarePages")
  if (cloudflarePages !== undefined && !isObject(cloudflarePages))
    problems.push(`cloudflarePages must be an object (got ${show(cloudflarePages)})`)
  sectionProblems(
    "cloudflarePages",
    CLOUDFLARE_PAGES_CONFIG,
    config.cloudflarePages,
    config as Record<string, unknown>,
    problems,
  )
  closedSectionProblems(
    "bunCompile",
    BUN_COMPILE_CONFIG,
    config.bunCompile,
    config as Record<string, unknown>,
    problems,
  )
  closedSectionProblems("awsLambda", AWS_LAMBDA_CONFIG, config.awsLambda, config as Record<string, unknown>, problems)
  closedSectionProblems(
    "gitlabPages",
    GITLAB_PAGES_CONFIG,
    config.gitlabPages,
    config as Record<string, unknown>,
    problems,
  )
  closedSectionProblems("firebase", FIREBASE_CONFIG, config.firebase, config as Record<string, unknown>, problems)
  sectionProblems("node", NODE_CONFIG, config.node, config as Record<string, unknown>, problems)
  const requestTimeout = at("node.requestTimeout")
  const headersTimeout = at("node.headersTimeout")
  if (isInteger(requestTimeout) && isInteger(headersTimeout) && requestTimeout > 0 && headersTimeout > requestTimeout) {
    problems.push(
      `node.headersTimeout must not be above node.requestTimeout (got ${headersTimeout} > ${requestTimeout})`,
    )
  }

  sectionProblems("app", APP_CONFIG, config.app, config as Record<string, unknown>, problems)
  if (at("app.history") === "hash" && at("ssr") !== false) problems.push('app.history "hash" needs ssr: false')
  problems.push(...hydrateProblems({ app: { hydrate: at("app.hydrate") }, islands: at("islands"), ssr: at("ssr") }))

  sectionProblems("prerender", PRERENDER_CONFIG, config.prerender, config as Record<string, unknown>, problems)

  const experimental = at("experimental")
  if (experimental !== undefined && !isObject(experimental))
    problems.push(`experimental must be an object (got ${show(experimental)})`)
  sectionProblems("experimental", EXPERIMENTAL_CONFIG, config.experimental, config as Record<string, unknown>, problems)
  const future = at("future")
  if (future !== undefined && !isObject(future)) problems.push(`future must be an object (got ${show(future)})`)
  sectionProblems("future", FUTURE_CONFIG, future, config as Record<string, unknown>, problems)

  topLevelProblems("appId", config as Record<string, unknown>, problems)
  topLevelProblems("islands", config as Record<string, unknown>, problems)

  closedSectionProblems("react", REACT_CONFIG, config.react, config as Record<string, unknown>, problems)
  closedSectionProblems("typescript", TYPESCRIPT_CONFIG, config.typescript, config as Record<string, unknown>, problems)

  markdownProblems(at("markdown"), config, problems)
  closedSectionProblems(
    "serviceWorker",
    SERVICE_WORKER_CONFIG,
    config.serviceWorker,
    config as Record<string, unknown>,
    problems,
  )
  closedSectionProblems(
    "skewProtection",
    SKEW_PROTECTION_CONFIG,
    config.skewProtection,
    config as Record<string, unknown>,
    problems,
  )
  closedSectionProblems("audit", AUDIT_CONFIG, config.audit, config as Record<string, unknown>, problems)

  const cache = at("server.cache")
  const profiles =
    isObject(cache) && isObject(cache.profiles)
      ? Object.keys(cache.profiles).filter((name) => PROFILE_NAME.test(name))
      : []
  if (at("routeRules") !== undefined)
    problems.push(
      ...routeRuleProblems(
        at("routeRules"),
        at("server.maxRequestBodySize"),
        at("app"),
        [...Object.keys(BUILTIN_CACHE_PROFILES), ...profiles],
        pagesFolderOf(at("srcDir"), at("dir.pages")),
      ),
    )
  topLevelProblems("ignore", config as Record<string, unknown>, problems)
  topLevelProblems("ignorePrefix", config as Record<string, unknown>, problems)
  topLevelProblems("publicAssets", config as Record<string, unknown>, problems)
  topLevelProblems("redirects", config as Record<string, unknown>, problems)
  return problems
}

const CACHE_DEFAULT_KEYS = ["maxAge", "swr", "staleMaxAge", "profile", "maxResolveTime", "staleIfError", "maxEntrySize"]

/** `server.cache` holds `profiles` (names to lifetimes) and `defaults` (the plain-data options merged under every cache). */
function cacheConfigProblems(cache: unknown): string[] {
  if (cache === undefined) return []
  if (!isObject(cache)) return [`server.cache must be an object (got ${show(cache)})`]
  const problems: string[] = []
  for (const key of Object.keys(cache))
    if (key !== "profiles" && key !== "defaults" && key !== "statusHeader")
      problems.push(`server.cache.${key} is not an option; use profiles, defaults or statusHeader`)
  if (
    cache.statusHeader !== undefined &&
    typeof cache.statusHeader !== "boolean" &&
    !(typeof cache.statusHeader === "string" && HEADER_NAME.test(cache.statusHeader))
  )
    problems.push(`server.cache.statusHeader must be true, false or a header name (got ${show(cache.statusHeader)})`)
  const seconds = (path: string, value: unknown, positive: boolean) => {
    if (!(typeof value === "number" && Number.isFinite(value) && (positive ? value > 0 : value >= 0)))
      problems.push(
        `${path} must be a ${positive ? "positive" : "non-negative"} number of seconds (got ${show(value)})`,
      )
  }
  const { profiles, defaults } = cache
  const names = new Set(Object.keys(BUILTIN_CACHE_PROFILES))
  if (profiles !== undefined) {
    if (!isObject(profiles))
      problems.push(`server.cache.profiles must be an object of profile names to { maxAge } (got ${show(profiles)})`)
    else {
      for (const [name, profile] of Object.entries(profiles)) {
        if (!PROFILE_NAME.test(name)) {
          problems.push(
            `server.cache.profiles key ${show(name)} must start with a lower-case letter and hold only a-z, 0-9 and -`,
          )
          continue
        }
        names.add(name)
        const at = `server.cache.profiles.${name}`
        if (!isObject(profile)) {
          problems.push(`${at} must be an object with maxAge (got ${show(profile)})`)
          continue
        }
        for (const key of Object.keys(profile))
          if (!["maxAge", "staleMaxAge", "clientMaxAge"].includes(key))
            problems.push(`${at}.${key} is not an option; use maxAge, staleMaxAge or clientMaxAge`)
        seconds(`${at}.maxAge`, profile.maxAge, true)
        for (const key of ["staleMaxAge", "clientMaxAge"])
          if (profile[key] !== undefined) seconds(`${at}.${key}`, profile[key], false)
      }
    }
  }
  if (defaults !== undefined) {
    if (!isObject(defaults)) problems.push(`server.cache.defaults must be an object (got ${show(defaults)})`)
    else {
      for (const [key, value] of Object.entries(defaults)) {
        const at = `server.cache.defaults.${key}`
        if (typeof value === "function") problems.push(`${at} is not an option here; defaults reach the server as JSON`)
        else if (!CACHE_DEFAULT_KEYS.includes(key))
          problems.push(`${at} is not an option; use ${CACHE_DEFAULT_KEYS.join(", ")}`)
      }
      if (defaults.maxAge !== undefined && typeof defaults.maxAge !== "function")
        seconds("server.cache.defaults.maxAge", defaults.maxAge, true)
      if (defaults.staleMaxAge !== undefined && typeof defaults.staleMaxAge !== "function")
        seconds("server.cache.defaults.staleMaxAge", defaults.staleMaxAge, false)
      if (defaults.staleIfError !== undefined && typeof defaults.staleIfError !== "function")
        seconds("server.cache.defaults.staleIfError", defaults.staleIfError, false)
      checkBoolean("server.cache.defaults.swr", defaults.swr, problems)
      const { maxResolveTime, profile } = defaults
      if (maxResolveTime !== undefined && !(typeof maxResolveTime === "number" && maxResolveTime >= 0))
        problems.push(
          `server.cache.defaults.maxResolveTime must be a number of seconds, 0 or Infinity (got ${show(maxResolveTime)})`,
        )
      const { maxEntrySize } = defaults
      if (
        maxEntrySize !== undefined &&
        !(typeof maxEntrySize === "number" && Number.isSafeInteger(maxEntrySize) && maxEntrySize > 0)
      )
        problems.push(
          `server.cache.defaults.maxEntrySize must be a positive integer of bytes (got ${show(maxEntrySize)})`,
        )
      if (profile !== undefined && !(typeof profile === "string" && names.has(profile)))
        problems.push(`server.cache.defaults.profile: unknown profile ${show(profile)}`)
    }
  }
  return problems
}

/** Whether `pattern` matches what a request it matched is sent on to, `path` of a target; a param or `**` counts where the target fills it at its own place. */
function matchesTarget(pattern: string, path: string, caseSensitive: boolean): boolean {
  const compiled = compilePattern(pattern, caseSensitive)
  const { raw, decoded } = pathSegments(path)
  const kept = compiled.segments.map(
    (segment, at) =>
      segment.kind !== "static" &&
      ((segment.kind === "rest" && raw[at] === "**") || (segment.name !== undefined && raw[at] === `:${segment.name}`)),
  )
  if (raw.some((text, at) => !kept[at] && (text.includes("**") || targetParams(`/${text}`).length > 0))) return false
  const tests = compiled.tests.map((own, at) => (kept[at] ? [] : own))
  return matchRule({ ...compiled, tests }, decoded, raw) !== undefined
}

/** The `redirect` and `rewrite` of a key that matches their target only because case is ignored, where it would answer again without end. */
function ownPathProblems(key: string, rule: RuleEntry, baseURL: unknown): string[] {
  const { pattern } = splitRuleKey(key)
  const base = typeof baseURL === "string" ? `/${baseURL}/`.replace(/\/{2,}/g, "/") : "/"
  const { redirect, rewrite, when } = rule
  const readsQuery = [...(when?.has ?? []), ...(when?.missing ?? [])].some(({ type }) => type === "query")
  const targets = [
    ["redirect", isObject(redirect) ? redirect.to : redirect, base],
    ["rewrite", rewrite, "/"],
  ] as const
  return targets.flatMap(([name, to, below]) => {
    if (typeof to !== "string" || !/^\/(?![\\/])/.test(to)) return []
    const changesQuery = to.includes("?") || (name === "redirect" && !keepsQuery(to))
    if (readsQuery && changesQuery) return []
    const path = stripBase(to.replace(/[?#].*$/s, ""), below)
    if (path === undefined || !matchesTarget(pattern, path, false) || matchesTarget(pattern, path, true)) return []
    return [
      `routeRules[${JSON.stringify(key)}].${name} goes to ${JSON.stringify(to)}, the same path under app.caseSensitive: false; remove it, a page answers 301 for its lower-case path already`,
    ]
  })
}

/** The checks of `routeRules`, for the config and for `addRouteRules`; `app` is the config's `app`. */
export function routeRuleProblems(
  rules: unknown,
  maxRequestBodySize: unknown,
  app: unknown,
  profiles: readonly string[] = Object.keys(BUILTIN_CACHE_PROFILES),
  pagesFolder = "app/pages",
): string[] {
  if (!isObject(rules)) return [`routeRules must be an object of patterns to rules (got ${show(rules)})`]
  const { baseURL, caseSensitive }: Record<string, unknown> = isObject(app) ? app : {}
  const problems: string[] = []
  for (const [key, value] of Object.entries(rules)) {
    const problem = routeRuleKeyProblem(key)
    if (problem) {
      problems.push(problem)
      continue
    }
    if (Array.isArray(value)) {
      value.forEach((entry, index) =>
        problems.push(...ruleEntryProblems(key, index, entry, maxRequestBodySize, profiles, pagesFolder)),
      )
      continue
    }
    if (!isObject(value)) {
      problems.push(`routeRules[${JSON.stringify(key)}] must be an object (got ${show(value)})`)
      continue
    }
    problems.push(...ruleProblems(key, value, maxRequestBodySize, [], profiles, pagesFolder))
  }
  if (!problems.length && caseSensitive === false)
    for (const [key, value] of Object.entries(rules))
      for (const rule of (Array.isArray(value) ? value : [value]) as RuleEntry[])
        problems.push(...ownPathProblems(key, rule, baseURL))
  if (!problems.length) {
    try {
      for (const key of cookieKeyConflicts(rules as RouteRuleTable, "varies", caseSensitive !== false))
        problems.push(
          `routeRules[${JSON.stringify(key)}].cache: allowCookies and varies: ["cookie"] cannot be set together`,
        )
    } catch {
      // a rule the matcher cannot compile is reported by its own checks
    }
  }
  return problems
}

const CDN_ISR_PRESETS = ["vercel", "netlify"]

/** An `isr` rule that keys on cookies, under a preset whose CDN keeps the page and keys on the path and `cache.allowQuery` only. */
export function isrCookieProblems(rules: RouteRuleTable, preset: string, caseSensitive: boolean): string[] {
  if (!CDN_ISR_PRESETS.includes(preset)) return []
  return cookieKeyConflicts(rules, "isr", caseSensitive).map(
    (key) =>
      `routeRules[${JSON.stringify(key)}] sets isr with cache.allowCookies or varies naming cookie; the ${preset} preset keeps isr pages in its CDN, which keys on the path and cache.allowQuery and ignores Vary, so one visitor's page would be served to everyone; use swr or cache instead of isr, or drop allowCookies and the cookie in varies`,
  )
}

const TENANT_ISR: Record<string, string> = {
  vercel:
    "the vercel preset revalidates an isr page at the deployment's own host only and can answer a tenant's visitor with the base site's prerendered page",
  netlify:
    "the netlify preset keeps an isr page in Netlify's durable cache, which is not known to keep one per host, so one tenant's page could answer another's",
}

/** An `isr` rule in an app that serves tenants, under a preset whose CDN may answer one tenant's visitor with another's page. */
export function isrTenantProblems(rules: RouteRuleTable, preset: string, tenants: boolean): string[] {
  const why = TENANT_ISR[runtimeName(preset)]
  if (!tenants || why === undefined) return []
  return Object.entries(rules)
    .filter(([key, value]) => hasIsrRule({ [key]: value }))
    .map(
      ([key]) =>
        `routeRules[${JSON.stringify(key)}] sets isr, and this app serves tenants: ${why}; use swr or cache instead of isr`,
    )
}

/** One entry of a rule list; the rule checks name it `routeRules["/"][0]`. */
function ruleEntryProblems(
  key: string,
  index: number,
  entry: unknown,
  maxRequestBodySize: unknown,
  profiles: readonly string[],
  pagesFolder: string,
): string[] {
  const at = `routeRules[${JSON.stringify(key)}][${index}]`
  if (!isObject(entry)) return [`${at} must be a rule object`]
  const { when, ...rule } = entry
  const problems: string[] = []
  for (const name of LIST_REFUSED) {
    if (rule[name] !== undefined)
      problems.push(
        `${at} sets ${name} in an entry list, where an entry applies only when no earlier one does; set ${name} on a method-less key whose value is a rule, not a list`,
      )
  }
  if (when !== undefined) {
    problems.push(...whenProblems(at, when))
    for (const name of Object.keys(rule)) {
      if (!WHEN_KEYS.includes(name) && !LIST_REFUSED.includes(name))
        problems.push(
          `${at} sets ${name} under when; a conditional entry takes redirect, rewrite, proxy, headers, noindex, swr, cache and ssr`,
        )
    }
  }
  const plain = `routeRules[${JSON.stringify(key)}]`
  problems.push(
    ...ruleProblems(key, rule, maxRequestBodySize, captureNames(when), profiles, pagesFolder).map((line) =>
      line.startsWith(plain) ? `${at}${line.slice(plain.length)}` : line,
    ),
  )
  return problems
}

/** The named groups of a `when.has` condition's `value`, which its entry's targets take as params. */
function captureNames(when: unknown): string[] {
  if (!isObject(when) || !Array.isArray(when.has)) return []
  return when.has.flatMap((condition) =>
    isObject(condition) && typeof condition.value === "string"
      ? [...condition.value.matchAll(/\(\?<([A-Za-z_$][\w$]*)>/g)].map((found) => found[1]!)
      : [],
  )
}

const CONDITION_TYPES = ["header", "cookie", "query", "host"]
/** Even a list's fallback entry is conditional, so a client could pick the entry that leaves these out. */
const LIST_REFUSED = ["basicAuth", "ipRestriction", "rateLimit", "cors"]

function whenProblems(at: string, when: unknown): string[] {
  if (!isObject(when) || (when.has === undefined && when.missing === undefined))
    return [`${at}.when must set has or missing`]
  const problems: string[] = []
  for (const side of ["has", "missing"]) {
    const list = when[side]
    if (list === undefined) continue
    if (!Array.isArray(list)) problems.push(`${at}.when.${side} must be an array of conditions (got ${show(list)})`)
    else
      list.forEach((condition, index) => problems.push(...conditionProblems(`${at}.when.${side}[${index}]`, condition)))
  }
  return problems
}

function conditionProblems(at: string, condition: unknown): string[] {
  if (!isObject(condition) || !CONDITION_TYPES.includes(condition.type as string))
    return [`${at}.type must be header, cookie, query or host`]
  const { type, key, value } = condition
  if (type === "host") {
    if (key !== undefined) return [`${at}: a host condition takes value, not key`]
    if (typeof value !== "string") return [`${at}.value must be a regular expression source (got ${show(value)})`]
  } else {
    const named = typeof key === "string" && (type === "header" ? HEADER_NAME.test(key) : key !== "")
    if (!named)
      return [
        `${at}.key must be a ${type === "header" ? "header" : type === "cookie" ? "cookie" : "query parameter"} name (got ${show(key)})`,
      ]
    if (value !== undefined && typeof value !== "string")
      return [`${at}.value must be a regular expression source (got ${show(value)})`]
  }
  if (typeof value !== "string") return []
  try {
    new RegExp(value)
    return []
  } catch (error) {
    return [`${at}.value is not a valid regular expression: ${(error as Error).message}`]
  }
}

function ruleProblems(
  pattern: string,
  rule: Record<string, unknown>,
  maxRequestBodySize: unknown,
  captures: string[] = [],
  profiles: readonly string[] = Object.keys(BUILTIN_CACHE_PROFILES),
  pagesFolder = "app/pages",
): string[] {
  const at = `routeRules[${JSON.stringify(pattern)}]`
  const problems: string[] = []
  const scope = { pattern, rule, captures, profiles, maxRequestBodySize }
  for (const name of Object.keys(ROUTE_RULE_KEYS) as Array<keyof typeof ROUTE_RULE_KEYS>) {
    const value = rule[name]
    if (value === undefined) continue
    ROUTE_RULE_KEYS[name].check?.(value, `${at}.${name}`, problems, scope)
    ROUTE_RULE_CHECKS[name]?.(value, `${at}.${name}`, problems, scope)
  }
  if ("appMiddleware" in rule)
    problems.push(`${at}.appMiddleware was removed; put the middleware in ${folderConfigOf(pattern, pagesFolder)}`)
  return problems
}

const isName = (value: unknown): value is string => typeof value === "string" && value !== ""

/** The first pages folder as the config writes it, `<srcDir>/<dir.pages[0]>`; `app/pages` by default. */
function pagesFolderOf(srcDir: unknown, pages: unknown): string {
  const first = Array.isArray(pages) ? pages[0] : pages
  return [isName(srcDir) ? srcDir : "app", isName(first) ? first : "pages"]
    .join("/")
    .replace(/\\/g, "/")
    .replace(/(^|\/)\.\//g, "$1")
    .replace(/\/{2,}/g, "/")
    .replace(/\/$/, "")
}

/**
 * The folder config of the pages a pattern covers, in the first pages folder: its static segments before the first `*` or
 * `**`, a `:param` as `[param]`.
 */
function folderConfigOf(pattern: string, pagesFolder: string): string {
  const segments: string[] = []
  for (const segment of pattern.split("/").filter(Boolean)) {
    if (segment.includes("*")) break
    segments.push(segment.replace(/^:(\w+)$/, "[$1]"))
  }
  return [pagesFolder, ...segments, "_meta.ts"].join("/")
}

/**
 * A `prerender: "shell"` rule outside `islands`, under an adapter whose `Await` cannot hold a value, or
 * with its own `cache-control`, checked at build once the pages' `meta.rules` are in the table.
 */
export function shellRuleProblems(
  rules: RouteRuleTable,
  islands: boolean,
  adapter: { name: string; shells?: boolean },
): string[] {
  return Object.entries(rules).flatMap(([pattern, value]) => {
    const shells = (Array.isArray(value) ? value : [value]).filter((rule) => rule.prerender === "shell")
    if (!shells.length) return []
    const at = `routeRules[${JSON.stringify(pattern)}]`
    const problems: string[] = []
    if (!islands) problems.push(`${at}.prerender: "shell" needs islands`)
    if (adapter.shells !== true)
      problems.push(
        `${at}.prerender: "shell" needs an adapter whose Await writes a held value as its fallback; ${adapter.name} does not, so its render would wait for the value`,
      )
    if (shells.some((rule) => Object.keys(rule.headers ?? {}).some((name) => name.toLowerCase() === "cache-control")))
      problems.push(
        `${at}.headers sets cache-control on a prerender: "shell" route; its answer holds the visitor's holes, so it is always private, no-store`,
      )
    return problems
  })
}

/** An `appLayout` name no file has, checked at build once the layouts are scanned. */
export function appRuleNameProblems(rules: RouteRuleTable, layouts: string[]): string[] {
  const problems: string[] = []
  const listed = Object.entries(rules).flatMap(([pattern, value]): Array<{ at: string; rule: RouteRule }> =>
    Array.isArray(value)
      ? value.map((rule, index) => ({ at: `routeRules[${JSON.stringify(pattern)}][${index}]`, rule }))
      : [{ at: `routeRules[${JSON.stringify(pattern)}]`, rule: value }],
  )
  for (const { at, rule } of listed) {
    if (typeof rule.appLayout === "string" && !layouts.includes(rule.appLayout))
      problems.push(`${at}.appLayout names "${rule.appLayout}", which is not in app/layouts`)
  }
  return problems
}

/** `/docs`, `docs` and `docs/` all become `/docs/`; the empty string becomes `/`. */
export function normalizePath(value: string): string {
  const trimmed = value.replace(/^\/+|\/+$/g, "")
  return trimmed ? `/${trimmed}/` : "/"
}

/** One warning per key of the user's config that is no Hamur key. */
export function unknownKeyWarnings(userKeys: Iterable<string>): string[] {
  const known = new Set<string>([
    ...CONFIG_KEYS,
    ...REMOVED_IMPORT_KEYS,
    "appConfig",
    "alias",
    ...REMOVED_LISTS.map((entry) => entry.key),
    ...REMOVED_KEYS.map((entry) => entry.path).filter((path) => !path.includes(".")),
  ])
  const warnings: string[] = []
  for (const key of new Set(userKeys)) {
    if (known.has(key)) continue
    const hint = suggest(key, CONFIG_KEYS)
    warnings.push(
      diagnostic("HAMUR_W0196", diagnostic("HAMUR_W0196", { key, hint: hint ? ` (did you mean "${hint}"?)` : "" })),
    )
  }
  return warnings
}

/** The top-level keys of a route rule no module may declare: Hamur's, a list entry's `when` and the removed `appMiddleware`. */
export const RESERVED_RULE_KEYS: readonly string[] = [...Object.keys(ROUTE_RULE_KEYS), "when", "appMiddleware"]

/** Each rule of `rules` with the path its messages start with, an entry of a list as `routeRules["/x"][1]`. */
interface ListedRule {
  at: string
  rule: Record<string, unknown>
  entry: boolean
}

function listedRules(rules: unknown): ListedRule[] {
  if (!isObject(rules)) return []
  return Object.entries(rules).flatMap(([pattern, value]): ListedRule[] => {
    const at = `routeRules[${JSON.stringify(pattern)}]`
    if (Array.isArray(value))
      return value.flatMap((rule, index) => (isObject(rule) ? [{ at: `${at}[${index}]`, rule, entry: true }] : []))
    return isObject(value) ? [{ at, rule: value, entry: false }] : []
  })
}

/** The problems the module rule keys' rows find in `rules`, each key checked by the row of the module that owns it. */
export function moduleRuleProblems(rules: unknown, rows: ReadonlyMap<string, RouteRuleKey>): string[] {
  const problems: string[] = []
  for (const { at, rule } of listedRules(rules))
    for (const [name, value] of Object.entries(rule))
      if (value !== undefined) rows.get(name)?.check?.(value, `${at}.${name}`, problems)
  return problems
}

/** One line per rule key that is neither Hamur's nor a module rule key, for a warning. */
export function unknownRuleKeyLines(rules: unknown, moduleKeys: Iterable<string>, from = ""): string[] {
  const known = [...Object.keys(ROUTE_RULE_KEYS), ...moduleKeys]
  const lines: string[] = []
  for (const { at, rule, entry } of listedRules(rules)) {
    for (const name of Object.keys(rule)) {
      if (known.includes(name) || name === "appMiddleware" || (entry && name === "when")) continue
      const hint = suggest(name, known)
      lines.push(
        diagnostic("HAMUR_W0259", {
          key: name,
          rule: at,
          hint: hint ? ` (did you mean "${hint}"?)` : "",
          from,
        }),
      )
    }
  }
  return lines
}

/**
 * Moves each graduated key of `config.experimental` to its new key, unless `given` (the config before the defaults) sets the new
 * key, and drops each removed key; returns one warning per key found. Run before `validateConfig`, so a moved value is checked as
 * the new key.
 */
export function moveExperimentalKeys(
  config: HamurConfig,
  given: HamurConfig,
  moved: Readonly<Record<string, string>> = EXPERIMENTAL_MOVED,
  removed: Readonly<Record<string, { version: string; replacement: string }>> = EXPERIMENTAL_REMOVED,
): string[] {
  const group = config.experimental as Record<string, unknown> | undefined
  if (!isObject(group)) return []
  const rest = { ...group }
  const warnings: string[] = []
  const valueAt = (source: unknown, path: string): unknown =>
    path.split(".").reduce<unknown>((value, key) => (isObject(value) ? value[key] : undefined), source)
  for (const [key, to] of Object.entries(moved)) {
    if (rest[key] === undefined) continue
    if (valueAt(given, to) === undefined) {
      const path = to.split(".")
      let target = config as Record<string, unknown>
      for (const part of path.slice(0, -1)) {
        target[part] = { ...(target[part] as object) }
        target = target[part] as Record<string, unknown>
      }
      target[path.at(-1)!] = rest[key]
    }
    delete rest[key]
    warnings.push(linkDiagnostic(HAMUR_W0262, { key, to }))
  }
  for (const [key, { version, replacement }] of Object.entries(removed)) {
    if (rest[key] === undefined) continue
    delete rest[key]
    warnings.push(linkDiagnostic(HAMUR_W0263, { key, version, replacement }))
  }
  config.experimental = rest as HamurConfig["experimental"]
  return warnings
}

/** Lines that do not stop a load: a key that was removed, an unknown experimental key. */
export function configWarnings(config: HamurConfig): string[] {
  const warnings: string[] = []
  const at = (path: string): unknown =>
    path.split(".").reduce<unknown>((value, key) => (isObject(value) ? value[key] : undefined), config)
  for (const { path, message } of REMOVED_KEYS)
    if (at(path) !== undefined) warnings.push(diagnostic("HAMUR_W0190", message))
  for (const [name, known, listKnown] of [
    ["experimental", EXPERIMENTAL_KEYS, false],
    ["future", FUTURE_KEYS, true],
  ] as const) {
    const group = at(name)
    if (!isObject(group)) continue
    for (const key of Object.keys(group)) {
      if ((known as readonly string[]).includes(key)) continue
      if (REMOVED_ENV_KEYS.some(({ path }) => path === `${name}.${key}`)) continue
      const hint = suggest(key, known)
      warnings.push(
        diagnostic(
          "HAMUR_W0191",
          diagnostic("HAMUR_W0191", {
            name,
            key,
            hint: listKnown
              ? `; known keys: ${known.length ? known.join(", ") : "none"}`
              : hint
                ? ` (did you mean "${hint}"?)`
                : "",
          }),
        ),
      )
    }
  }
  const directives = at("server.csp.directives")
  if (isObject(directives)) {
    for (const name of Object.keys(directives))
      if (CSP_DIRECTIVE_NAME.test(name) && !CSP_DIRECTIVES.has(name))
        warnings.push(diagnostic("HAMUR_W0192", diagnostic("HAMUR_W0192", { name: JSON.stringify(name) })))
  }
  const cdn = cdnURLOf(at("app.cdnURL"))
  const connect = isObject(directives) ? directives["connect-src"] : undefined
  if (cdn && at("server.csp") && Array.isArray(connect) && !sourcesAllow(connect, new URL(cdn).origin))
    warnings.push(diagnostic("HAMUR_W0261", diagnostic("HAMUR_W0261", { origin: new URL(cdn).origin })))
  warnings.push(...routeRuleWarnings(at("routeRules")))
  return warnings
}

/** A rule that sets `stream: true` beside a key that buffers its paths anyway. */
export function streamRuleWarning(pattern: string, rule: Record<string, unknown>, from = ""): string | undefined {
  if (rule.stream !== true) return undefined
  const values = (reason: string) => ({ pattern: JSON.stringify(pattern), reason, from })
  if (rule.prerender === true)
    return diagnostic("HAMUR_W0194", values("the path is prerendered, and a prerendered page is written whole"))
  if (!cachesAnswers(rule)) return undefined
  const by =
    rule.isr !== undefined && rule.isr !== false
      ? "isr"
      : rule.swr !== undefined && rule.swr !== false
        ? "swr"
        : "cache"
  return diagnostic("HAMUR_W0194", values(`the path is cached by ${by}, and a cached answer is buffered`))
}

/** The warnings of `routeRules`, for the config and for `addRouteRules`. */
export function routeRuleWarnings(rules: unknown): string[] {
  if (!isObject(rules)) return []
  const warnings: string[] = []
  for (const [pattern, value] of Object.entries(rules)) {
    for (const rule of Array.isArray(value) ? value : [value]) {
      if (!isObject(rule)) continue
      const buffered = streamRuleWarning(pattern, rule)
      if (buffered) warnings.push(diagnostic("HAMUR_W0194", buffered))
      if (!isObject(rule.cors) || corsRuleProblems(`routeRules[${JSON.stringify(pattern)}].cors`, rule.cors).length)
        continue
      for (const loose of corsPlan(rule.cors as CorsOptions).loose)
        warnings.push(
          linkDiagnostic(HAMUR_W2005, {
            place: `routeRules[${JSON.stringify(pattern)}].cors`,
            pattern: String(loose),
          }),
        )
    }
  }
  return warnings
}

/** One warning per `hooks` name that is neither in the core's `HamurHooks` nor in a loaded module's `meta.hooks`. */
export function unknownHookWarnings(names: Iterable<string>, moduleHooks: Iterable<string>): string[] {
  const known: string[] = [...HOOK_NAMES, ...moduleHooks]
  const warnings: string[] = []
  for (const name of names) {
    if (known.includes(name)) continue
    const hint = suggest(name, known)
    warnings.push(
      diagnostic("HAMUR_W0195", diagnostic("HAMUR_W0195", { name, hint: hint ? ` (did you mean "${hint}"?)` : "" })),
    )
  }
  return warnings
}
