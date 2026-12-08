import { diagnostic } from "../shared/diagnostic-link.ts"
import { suggest } from "../shared/suggest.ts"
import { BUN_LOADER_EXTENSIONS } from "../shared/bun-loaders.ts"
import { APP_ID_PATTERN } from "../shared/app-id.ts"
import { cdnURLError, cdnURLOf, originError } from "../shared/public-url.ts"
import { siteOrigin, tenantHost } from "../shared/site.ts"
import { isViewTransitionType } from "../app/view-transition-option.ts"
import type { HamurHooks } from "../build/context.ts"
import type { HamurConfig, HamurFutureFlags, StorageMount } from "./types.ts"
import { importName } from "./imports.ts"
import { realmProblem } from "../server/crypto/basic-auth.ts"
import { ipRestrictionPlan, type IPRestrictionOptions } from "../server/ip-restriction.ts"
import { rateLimitProblems } from "../server/rate-limit.ts"
import { corsPlan, looseOriginWarning, type CorsOptions } from "../server/cors.ts"
import { isTimeout } from "../server/deadline.ts"
import { BUILTIN_CACHE_PROFILES, PROFILE_NAME } from "../server/cache-profile.ts"
import { cacheTagProblem } from "../server/cache-tag.ts"
import { cookieVaryConflict, isCacheBase, isCookieAllowList, isQueryAllowList } from "../server/cache-key.ts"
import { isRedisUrl } from "../server/storage/resp.ts"
import { DRIVER_FUNCTIONS, isStorageMount, mountLayers } from "../storage/built-in.ts"
import { isEnvRef } from "../shared/env-ref.ts"
import {
  cachesAnswers,
  cookieKeyConflicts,
  patternParams,
  routeRuleKeyProblem,
  routeRulePatternProblem,
  splitRuleKey,
  targetParams,
  WHEN_KEYS,
  type RouteRule,
  type RouteRuleTable,
} from "../shared/route-rules.ts"
import { isHydrationMismatchMode } from "../shared/hydration.ts"
import { SERVER_BUNDLE_ID } from "../build/server-bundles.ts"
import { THEME_NAMES } from "../markdown/highlight/themes.ts"

/** The top-level keys of `HamurConfig`; a module's `configKey` is the only other key that does not warn. */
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
  "modules",
  "ignore",
  "ignorePrefix",
  "agentRules",
  "storage",
  "devStorage",
  "server",
  "prerender",
  "build",
  "extends",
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

/** The form an option took before `env("NAME")`: an object whose one key is `runtimeConfig`, holding a string. */
const isRemovedSecret = (value: unknown): boolean =>
  isObject(value) && Object.keys(value).length === 1 && typeof value.runtimeConfig === "string"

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

/** A secret option: the text, or `env("NAME")`; the removed `{ runtimeConfig }` form is reported once by `removedSecretProblems`. */
const isSecretOption = (value: unknown): boolean =>
  isEnvRef(value) || isRemovedSecret(value) || (typeof value === "string" && value !== "")

/** Keys that were once config and now only log: `path` is the dotted key, `message` the line after `[hamur] `. */
const REMOVED_KEYS = [{ path: "build.target", message: "build.target was removed: Bun.build has no language level" }]

/** The keys of `HamurConfig.future`; a flag comes in with its first reader. */
const FUTURE_KEYS = [] as const satisfies readonly (keyof HamurFutureFlags)[]

/** The keys of `HamurConfig.experimental`; a key comes in with its first reader. */
export const EXPERIMENTAL_KEYS = ["webmcp", "svelteAsync", "reactCompiler", "runtimeBaseURL", "mcp"] as const

/** Keys that graduated: the key under `experimental` and the key that took its place. The old name still loads for one minor release. */
export const EXPERIMENTAL_MOVED: Record<string, string> = {
  islands: "islands",
  offlineRetry: "app.offlineRetry",
}

/** Keys that were removed: the key under `experimental` and the version that removed it, then what replaces it, as `<version>: <what>`. */
export const EXPERIMENTAL_REMOVED: Record<string, string> = {}

const SITE_KEYS = ["url", "name", "description", "env", "indexable", "canonicalQuery", "headDefaults", "tenants"]
const TENANT_KEYS = ["hosts", "url", "name", "indexable"]

/** A value as JSON where it is one (`{}`, `[]`), else as `show` writes it. */
function showJson(value: unknown): string {
  if (!Array.isArray(value) && !isObject(value)) return show(value)
  try {
    return JSON.stringify(value) ?? show(value)
  } catch {
    return show(value)
  }
}

/** The origin a tenant `url` such as `b.com` was meant to be, for the example in its message. */
function exampleOrigin(value: unknown): string {
  if (typeof value !== "string") return "https://example.com"
  try {
    return new URL(`https://${value.replace(/^[a-z][a-z\d+.-]*:\/\//i, "")}`).origin
  } catch {
    return "https://example.com"
  }
}

/** The problems of `site.tenants`. */
function tenantProblems(tenants: unknown): string[] {
  if (!Array.isArray(tenants)) return [`site.tenants must be an array (got ${showJson(tenants)})`]
  const problems: string[] = []
  const seen = new Set<string>()
  const twice = new Set<string>()
  tenants.forEach((tenant: unknown, index) => {
    const at = `site.tenants[${index}]`
    if (!isObject(tenant) || tenant.hosts === undefined || tenant.url === undefined) {
      problems.push(`${at} must be an object with hosts and url (got ${showJson(tenant)})`)
      return
    }
    for (const key of Object.keys(tenant))
      if (!TENANT_KEYS.includes(key)) problems.push(`${at}.${key} is not an option`)
    const { hosts } = tenant
    if (!Array.isArray(hosts) || hosts.length === 0)
      problems.push(`${at}.hosts must be a non-empty array of host names (got ${showJson(hosts)})`)
    else
      hosts.forEach((host: unknown, position) => {
        const name = tenantHost(host)
        if (name === undefined)
          problems.push(
            `${at}.hosts[${position}] ${show(host)} must be a host name in lower case, without a port or wildcard`,
          )
        else if (seen.has(name)) twice.add(name)
        else seen.add(name)
      })
    if (siteOrigin(tenant.url) === undefined)
      problems.push(`${at}.url ${show(tenant.url)} must be an origin such as "${exampleOrigin(tenant.url)}"`)
    if (tenant.name !== undefined && !(typeof tenant.name === "string" && tenant.name !== ""))
      problems.push(`${at}.name must be a non-empty string (got ${show(tenant.name)})`)
    checkBoolean(`${at}.indexable`, tenant.indexable, problems)
  })
  for (const host of twice) problems.push(`site.tenants: host "${host}" is listed twice`)
  return problems
}

/** The problems of `site`. */
function siteProblems(config: HamurConfig): string[] {
  const problems: string[] = []
  const site: unknown = (config as Record<string, unknown>).site
  if (site !== undefined) {
    if (!isObject(site)) problems.push(`site must be an object (got ${show(site)})`)
    else {
      for (const key of Object.keys(site)) if (!SITE_KEYS.includes(key)) problems.push(`site.${key} is not an option`)
      if (site.url !== undefined && siteOrigin(site.url) === undefined)
        problems.push(
          `site.url ${show(site.url)} must be an origin such as "https://example.com" (app.baseURL adds the path)`,
        )
      for (const key of ["name", "description", "env"]) {
        const value = site[key]
        if (value !== undefined && !(typeof value === "string" && value !== ""))
          problems.push(`site.${key} must be a non-empty string (got ${show(value)})`)
      }
      for (const key of ["indexable", "headDefaults"]) checkBoolean(`site.${key}`, site[key], problems)
      const query = site.canonicalQuery
      if (
        query !== undefined &&
        !(Array.isArray(query) && query.every((name) => typeof name === "string" && name !== ""))
      )
        problems.push(`site.canonicalQuery must be an array of query parameter names (got ${show(query)})`)
      if (site.tenants !== undefined) problems.push(...tenantProblems(site.tenants))
    }
  }
  return problems
}

/** `Bun.Build.CompileTarget` of bun-types 1.4.4 (`bun.d.ts` 3170): SIMD, then libc (linux only); windows has the SIMD forms for x64 only. */
const COMPILE_TARGET =
  /^bun-(?:(?:darwin|linux)-(?:x64|arm64|aarch64)(?:-(?:baseline|modern))?|linux-(?:x64|arm64|aarch64)(?:-(?:baseline|modern))?-(?:glibc|musl)|windows-(?:x64|arm64|aarch64)|windows-x64-(?:baseline|modern))$/
const CODINGS = ["gzip", "brotli", "zstd"]
const PASSWORD_ALGORITHMS = ["pbkdf2-sha256", "argon2id"]
const SOURCEMAPS = ["none", "linked", "external"]
const TRAILING_SLASH = ["ignore", "redirect", "always", "strict"]
const HISTORIES = ["browser", "hash"]
const CLIENT_BUNDLES = ["split", "single", "inline"]
const NOT_FOUND_MODES = ["root", "fuzzy"]
const ROUTE_DISCOVERIES = ["initial", "lazy"]
const ANNOUNCER_POLITENESS = ["polite", "assertive", "off"]
const NAVIGATION_FOCUS = ["heading", "root", "none"]
const EAGERNESS = ["conservative", "moderate", "eager", "immediate"]
const NAVIGATION_SCROLL_KEY = ["entry", "path"]
const CHUNK_ERRORS = ["reload", "reload-immediate", "manual"]
const SRI_ALGORITHMS = ["sha256", "sha384", "sha512"]
const CROSS_ORIGIN = ["anonymous", "use-credentials"]
const REDIRECT_STATUS = [301, 302, 303, 307, 308]

export function show(value: unknown): string {
  if (value === undefined) return "undefined"
  if (typeof value === "number") return String(value)
  if (value === null || typeof value === "string" || typeof value === "boolean") return JSON.stringify(value)
  if (typeof value === "function") return "a function"
  return Array.isArray(value) ? "an array" : typeof value === "object" ? "an object" : String(value)
}

function list(values: readonly (string | number)[]): string {
  const quoted = values.map((value) => JSON.stringify(value))
  return quoted.length > 1 ? `${quoted.slice(0, -1).join(", ")} or ${quoted.at(-1)}` : quoted.join("")
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value)
const isInteger = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value)

const LINK_PROTOCOL = /^[a-z][a-z\d+.-]*$/
const TAG_NAME = /^[a-z][a-z\d-]*$/
const NOT_AN_APP_ROOT = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "source",
  "track",
  "wbr",
  "script",
  "style",
  "template",
  "textarea",
  "title",
  "noscript",
  "iframe",
  "html",
  "head",
  "body",
])
const ATTRIBUTE_NAME = /^[a-zA-Z_:][-a-zA-Z\d_:.]*$/
const HOST_NAME = /^\.?[a-z\d_-]+(?:\.[a-z\d_-]+)*$/i
const HEADER_NAME = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/

function originOf(value: unknown): string {
  try {
    const { origin } = new URL(String(value))
    if (origin !== "null") return origin
  } catch {}
  return "https://admin.example.com"
}

const isOrigin = (value: unknown): boolean => typeof value === "string" && originOf(value) === value

const SERVER_LOGGER_CALLS = ["console", "console.log", "console.warn", "console.error"]
const LOG_LEVELS = ["trace", "debug", "info", "warn", "error", "fatal", "silent"]
const LOG_FORMATS = ["json", "pretty", false]
const DEBUG_KEYS = ["hooks", "templates", "modules"]

const PRERENDER_FORMATS: readonly string[] = ["directory", "file", "preserve"]
const PRERENDER_CONFLICTS: readonly string[] = ["error", "warn", "ignore"]
const PRERENDER_REPORTS: readonly string[] = ["fail", "warn", "ignore"]
const QUEUE_NAME = /^[a-z0-9][a-z0-9_-]*$/
const BINDING_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/
const oneOf = (values: readonly unknown[]): string => values.map((value) => JSON.stringify(value)).join(", ")
const isHttpUrl = (value: unknown): boolean => {
  if (typeof value !== "string") return false
  try {
    return ["http:", "https:"].includes(new URL(value).protocol)
  } catch {
    return false
  }
}

/** A boolean or an object with only `keys`; the object is returned for its own checks. */
function switchObject(
  path: string,
  value: unknown,
  keys: readonly string[],
  problems: string[],
): Record<string, unknown> | undefined {
  if (value === undefined || typeof value === "boolean") return undefined
  if (!isObject(value)) {
    problems.push(`${path} must be a boolean or { ${keys.map((key) => `${key}?`).join(", ")} } (got ${show(value)})`)
    return undefined
  }
  for (const key of Object.keys(value)) if (!keys.includes(key)) problems.push(`${path}.${key} is not an option`)
  return value
}

function checkPath(path: string, value: unknown, problems: string[]): void {
  if (value !== undefined && !(typeof value === "string" && value.startsWith("/")))
    problems.push(`${path} must be a path starting with "/" (got ${show(value)})`)
}

function transitionProblems(path: string, value: unknown, problems: string[]): void {
  if (value === undefined || value === false) return
  if (!isObject(value) || typeof value.name !== "string" || value.name === "")
    return void problems.push(`${path} must be false or { name, mode?, appear?, duration? } (got ${show(value)})`)
  if (value.mode !== undefined && value.mode !== "out-in" && value.mode !== "in-out" && value.mode !== "default")
    problems.push(`${path}.mode must be "out-in", "in-out" or "default" (got ${show(value.mode)})`)
  checkBoolean(`${path}.appear`, value.appear, problems)
  const { duration } = value
  const ms = (item: unknown) => typeof item === "number" && Number.isFinite(item) && item >= 0
  if (duration !== undefined && !ms(duration) && !(isObject(duration) && ms(duration.enter) && ms(duration.leave)))
    problems.push(`${path}.duration must be a number of milliseconds or { enter, leave } (got ${show(duration)})`)
}

function viewTransitionProblems(value: unknown, problems: string[]): void {
  if (value === undefined || typeof value === "boolean" || value === "always") return
  if (
    isObject(value) &&
    (value.enabled === undefined || typeof value.enabled === "boolean" || value.enabled === "always")
  ) {
    if (value.types !== undefined && !(Array.isArray(value.types) && value.types.every(isViewTransitionType)))
      problems.push('app.viewTransition.types must be an array of non-empty strings without whitespace, not "false"')
    return
  }
  problems.push(`app.viewTransition must be true, false, "always" or { enabled, types? } (got ${show(value)})`)
}

function keepaliveProblems(value: unknown, problems: string[]): void {
  if (value === undefined || typeof value === "boolean") return
  if (!isObject(value)) return void problems.push(`app.keepalive must be true, false or { max } (got ${show(value)})`)
  if (value.max !== undefined && !(isInteger(value.max) && value.max > 0))
    problems.push(`app.keepalive.max must be a positive integer (got ${show(value.max)})`)
}

/** `app.update.pollInterval` is a positive integer of ms or `false`, `reloadOnNavigate` a boolean. */
function updateProblems(value: unknown, problems: string[]): void {
  if (value === undefined) return
  if (!isObject(value))
    return void problems.push(`app.update must be an object such as { pollInterval: 3600000 } (got ${show(value)})`)
  const interval = value.pollInterval
  if (interval !== undefined && interval !== false && !(isInteger(interval) && interval > 0))
    problems.push(`app.update.pollInterval must be a positive integer of milliseconds or false (got ${show(interval)})`)
  const reload = value.reloadOnNavigate
  if (reload !== undefined && typeof reload !== "boolean")
    problems.push(`app.update.reloadOnNavigate must be a boolean (got ${show(reload)})`)
}

function navigationProblems(value: unknown, problems: string[]): void {
  if (value === undefined) return
  if (!isObject(value))
    return void problems.push(`app.navigation must be an object such as { pendingMs: 1000 } (got ${show(value)})`)
  for (const key of ["pendingMs", "pendingMinMs"] as const) {
    const ms = value[key]
    if (ms !== undefined && !(typeof ms === "number" && Number.isFinite(ms) && ms >= 0))
      problems.push(`app.navigation.${key} must be a finite number of milliseconds, 0 or more (got ${show(ms)})`)
  }
  if (value.focus !== undefined && !NAVIGATION_FOCUS.includes(value.focus as string))
    problems.push(`app.navigation.focus must be ${list(NAVIGATION_FOCUS)} (got ${show(value.focus)})`)
  if (value.scrollKey !== undefined && !NAVIGATION_SCROLL_KEY.includes(value.scrollKey as string))
    problems.push(`app.navigation.scrollKey must be ${list(NAVIGATION_SCROLL_KEY)} (got ${show(value.scrollKey)})`)
  checkBoolean("app.navigation.repaint", value.repaint, problems)
}

function routeAnnouncerProblems(value: unknown, problems: string[]): void {
  if (value === undefined || value === false) return
  if (!isObject(value))
    return void problems.push(
      `app.routeAnnouncer must be false or an object such as { politeness: "polite" } (got ${show(value)})`,
    )
  if (value.politeness !== undefined && !ANNOUNCER_POLITENESS.includes(value.politeness as string))
    problems.push(`app.routeAnnouncer.politeness must be ${list(ANNOUNCER_POLITENESS)} (got ${show(value.politeness)})`)
}

const PREFETCH_TRIGGERS = ["interaction", "visibility", "tap", "render"]

function linkProblems(value: unknown, problems: string[]): void {
  if (value === undefined) return
  if (!isObject(value))
    return void problems.push(`app.link must be an object such as { activeClass: "on" } (got ${show(value)})`)
  for (const key of ["activeClass", "exactActiveClass", "pendingClass", "prefetchedClass"] as const)
    if (value[key] !== undefined && typeof value[key] !== "string")
      problems.push(`app.link.${key} must be a string (got ${show(value[key])})`)
  const rel = value.externalRelAttribute
  if (rel !== undefined && rel !== false && typeof rel !== "string")
    problems.push(`app.link.externalRelAttribute must be a string or false (got ${show(rel)})`)
  if (value.prefetch !== undefined && typeof value.prefetch !== "boolean")
    problems.push(`app.link.prefetch must be true or false (got ${show(value.prefetch)})`)
  const on = value.prefetchOn
  const triggers =
    isObject(on) && Object.keys(on).every((key) => PREFETCH_TRIGGERS.includes(key) && typeof on[key] === "boolean")
  if (on !== undefined && !(typeof on === "string" && PREFETCH_TRIGGERS.includes(on)) && !triggers)
    problems.push(
      `app.link.prefetchOn must be ${PREFETCH_TRIGGERS.map((name) => JSON.stringify(name)).join(", ")} or an object of those keys (got ${show(on)})`,
    )
  const delay = value.prefetchDelay
  if (delay !== undefined && !(typeof delay === "number" && Number.isFinite(delay) && delay >= 0))
    problems.push(`app.link.prefetchDelay must be a finite number of milliseconds, 0 or more (got ${show(delay)})`)
}

function speculationRulesProblems(value: unknown, problems: string[]): void {
  if (value === undefined || value === false) return
  if (!isObject(value))
    return void problems.push(
      `app.speculationRules must be false or an object such as { prefetch: "moderate" } (got ${show(value)})`,
    )
  for (const key of Object.keys(value))
    if (key !== "prefetch" && key !== "prerender")
      problems.push(`app.speculationRules.${key} is not an option; use prefetch or prerender`)
  for (const key of ["prefetch", "prerender"]) {
    const eagerness = value[key]
    if (eagerness !== undefined && eagerness !== false && !EAGERNESS.includes(eagerness as string))
      problems.push(
        `app.speculationRules.${key} must be ${EAGERNESS.map((name) => JSON.stringify(name)).join(", ")} or false (got ${show(eagerness)})`,
      )
  }
}

const ISLAND_LIBRARIES = ["react", "preact", "vue", "svelte", "solid"]

/** `islands` is a boolean or `{ libraries }`, and `libraries` only for an html app. */
function islandsProblems(value: unknown, framework: unknown, problems: string[]): void {
  if (value === undefined || typeof value === "boolean") return
  if (!isObject(value)) {
    problems.push(`islands must be a boolean or { libraries?: string[] } (got ${show(value)})`)
    return
  }
  for (const key of Object.keys(value)) if (key !== "libraries") problems.push(`islands.${key} is not an option`)
  const { libraries } = value
  if (libraries === undefined) return
  if (!Array.isArray(libraries) || libraries.some((name) => typeof name !== "string")) {
    problems.push(`islands.libraries must be an array of library names (got ${show(libraries)})`)
    return
  }
  if (framework !== "html") {
    problems.push("islands.libraries is only for html apps")
    return
  }
  const seen = new Set<string>()
  for (const name of libraries as string[]) {
    if (name === "angular") problems.push('islands.libraries lists angular: Angular islands need framework "angular"')
    else if (!ISLAND_LIBRARIES.includes(name))
      problems.push(`islands.libraries lists ${show(name)}; use ${ISLAND_LIBRARIES.join(", ")}`)
    else if (seen.has(name)) problems.push(`islands.libraries lists ${name} twice`)
    seen.add(name)
  }
}

/** `serviceWorker.register` and `serviceWorker.dev` are booleans; `serviceWorker.generate` is `false`, `"precache"` or `"unregister"`. */
function serviceWorkerProblems(value: unknown, problems: string[]): void {
  if (value === undefined) return
  if (!isObject(value)) return void problems.push(`serviceWorker must be an object (got ${show(value)})`)
  for (const key of Object.keys(value))
    if (key !== "register" && key !== "dev" && key !== "generate")
      problems.push(`serviceWorker.${key} is not an option`)
  for (const key of ["register", "dev"]) checkBoolean(`serviceWorker.${key}`, value[key], problems)
  const { generate } = value
  if (generate !== undefined && generate !== false && generate !== "precache" && generate !== "unregister")
    problems.push(`serviceWorker.generate must be false, "precache" or "unregister" (got ${show(generate)})`)
}

/** `skewProtection.keep` is an integer from 0 to 10, and above 0 needs an `app.buildAssetsDir` that is not the root. */
function skewProtectionProblems(value: unknown, assetsDir: unknown, problems: string[]): void {
  if (value === undefined) return
  if (!isObject(value)) return void problems.push(`skewProtection must be an object (got ${show(value)})`)
  for (const key of Object.keys(value)) if (key !== "keep") problems.push(`skewProtection.${key} is not an option`)
  const { keep } = value
  if (keep !== undefined && !(isInteger(keep) && keep >= 0 && keep <= 10))
    problems.push(`skewProtection.keep must be an integer from 0 to 10 (got ${show(keep)})`)
  else if (
    typeof keep === "number" &&
    keep > 0 &&
    typeof assetsDir === "string" &&
    assetsDir.replace(/^\/+|\/+$/g, "") === ""
  )
    problems.push(
      `skewProtection.keep needs an app.buildAssetsDir below the root, such as "/_hamur/" (got ${show(assetsDir)})`,
    )
}

/** The keys `parseMarkdown` and the build read; later keys are checked by the items that build them. */
function markdownProblems(value: unknown, problems: string[]): void {
  if (value === undefined) return
  if (!isObject(value)) return void problems.push(`markdown must be an object (got ${show(value)})`)
  for (const key of ["html", "hardSoftBreaks", "underline", "latexMath", "wikiLinks", "contentHeading"])
    checkBoolean(`markdown.${key}`, value[key], problems)
  switchObject("markdown.autolinks", value.autolinks, ["url", "www", "email"], problems)
  const links = value.headingLinks
  if (links !== undefined && links !== false && links !== "prepend" && links !== "wrap")
    problems.push(`markdown.headingLinks must be false, "prepend" or "wrap" (got ${show(links)})`)
  const linkDepth = value.headingLinkDepth
  if (
    linkDepth !== undefined &&
    !(Array.isArray(linkDepth) && linkDepth.every((n) => isInteger(n) && n >= 1 && n <= 6))
  )
    problems.push(`markdown.headingLinkDepth must be an array of heading depths from 1 to 6 (got ${show(linkDepth)})`)
  const speed = value.wordsPerMinute
  if (speed !== undefined && !(typeof speed === "number" && Number.isFinite(speed) && speed > 0))
    problems.push(`markdown.wordsPerMinute must be a positive number (got ${show(speed)})`)
  const external = value.externalLinks
  if (external !== undefined && external !== false) {
    if (!isObject(external))
      problems.push(`markdown.externalLinks must be false or { target?, rel? } (got ${show(external)})`)
    else {
      if (external.target !== undefined && typeof external.target !== "string")
        problems.push(`markdown.externalLinks.target must be a string (got ${show(external.target)})`)
      if (
        external.rel !== undefined &&
        !(Array.isArray(external.rel) && external.rel.every((item) => typeof item === "string"))
      )
        problems.push(`markdown.externalLinks.rel must be an array of strings (got ${show(external.rel)})`)
    }
  }
  for (const key of ["remarkPlugins", "rehypePlugins"]) {
    const entries = value[key]
    if (entries === undefined) continue
    if (!Array.isArray(entries)) {
      problems.push(`markdown.${key} must be an array (got ${show(entries)})`)
      continue
    }
    entries.forEach((entry: unknown, index) => {
      const attacher = Array.isArray(entry) && entry.length >= 1 && entry.length <= 2 ? entry[0] : entry
      if (typeof attacher === "string")
        problems.push(
          `markdown.${key}[${index}] is ${JSON.stringify(attacher)}, a string; import the plugin and list it: import ${importName(attacher)} from ${JSON.stringify(attacher)}`,
        )
      else if (typeof attacher !== "function")
        problems.push(`markdown.${key}[${index}] must be an imported plugin or [plugin, options] (got ${show(entry)})`)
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

export const OPENAPI_NAME = /^[a-z][a-z0-9-]*$/
const URL_SCHEME = /^[a-z][a-z\d+.-]+:/i

/** Each `typescript.openapi` entry has a lower-case name, a file path or `https:` URL as `source` and an absolute `http(s)` `baseURL`. */
function openApiProblems(openapi: unknown, problems: string[]): void {
  if (openapi === undefined) return
  if (!isObject(openapi)) return void problems.push(`typescript.openapi must be an object (got ${show(openapi)})`)
  for (const [name, entry] of Object.entries(openapi)) {
    if (!OPENAPI_NAME.test(name)) {
      problems.push(`typescript.openapi name ${JSON.stringify(name)} must be lower-case letters, digits and "-"`)
      continue
    }
    const path = `typescript.openapi.${name}`
    if (!isObject(entry)) {
      problems.push(`${path} must be an object with source and baseURL (got ${show(entry)})`)
      continue
    }
    for (const key of Object.keys(entry))
      if (!["source", "baseURL"].includes(key)) problems.push(`${path}.${key} is not an option`)
    const { source, baseURL } = entry
    if (typeof source !== "string" || !source || (URL_SCHEME.test(source) && !source.startsWith("https://")))
      problems.push(`${path}.source must be a file path or an https: URL`)
    if (!isHttpUrl(baseURL)) problems.push(`${path}.baseURL must be an absolute http(s) URL`)
  }
}

function checkBoolean(path: string, value: unknown, problems: string[]): void {
  if (value !== undefined && typeof value !== "boolean") problems.push(`${path} must be a boolean (got ${show(value)})`)
}

function checkOtlpFields(path: string, otlp: Record<string, unknown>, problems: string[]): void {
  if (otlp.endpoint !== undefined && !isHttpUrl(otlp.endpoint))
    problems.push(`${path}.endpoint must be an http: or https: URL (got ${show(otlp.endpoint)})`)
  const headers = otlp.headers
  if (
    headers !== undefined &&
    !(isObject(headers) && Object.values(headers).every((value) => typeof value === "string"))
  ) {
    problems.push(`${path}.headers must be an object of strings (got ${show(headers)})`)
  }
  if (otlp.timeout !== undefined && !(isInteger(otlp.timeout) && otlp.timeout > 0))
    problems.push(`${path}.timeout must be a positive integer in ms (got ${show(otlp.timeout)})`)
}

function checkOtlp(path: string, otlp: unknown, problems: string[]): void {
  if (isObject(otlp)) {
    for (const key of Object.keys(otlp))
      if (!["endpoint", "headers", "timeout"].includes(key)) problems.push(`${path}.${key} is not an option`)
    checkOtlpFields(path, otlp, problems)
  } else if (otlp !== undefined && otlp !== false) {
    problems.push(`${path} must be false or { endpoint?, headers?, timeout? } (got ${show(otlp)})`)
  }
}

function checkRatio(path: string, value: unknown, problems: string[], orBoolean = false): void {
  if (value === undefined || (orBoolean && typeof value === "boolean")) return
  if (!(typeof value === "number" && value >= 0 && value <= 1))
    problems.push(`${path} must be ${orBoolean ? "a boolean or " : ""}a number from 0 to 1 (got ${show(value)})`)
}

function validateDevHandlers(handlers: unknown, problems: string[]): void {
  if (handlers === undefined) return
  if (!Array.isArray(handlers)) {
    problems.push(`devServer.handlers must be an array of { route, handler } (got ${show(handlers)})`)
    return
  }
  handlers.forEach((entry: unknown, index) => {
    const at = `devServer.handlers[${index}]`
    if (!isObject(entry)) return void problems.push(`${at} must be { route, handler } (got ${show(entry)})`)
    for (const key of Object.keys(entry))
      if (key !== "route" && key !== "handler") problems.push(`${at}.${key} is not an option`)
    if (typeof entry.route !== "string" || !entry.route.startsWith("/"))
      problems.push(`${at}.route ${show(entry.route)} must start with "/"`)
    if (!(typeof entry.handler === "string" && entry.handler.length > 0))
      problems.push(`${at}.handler must be a file path (got ${show(entry.handler)})`)
  })
}

const DB_QUEUE_KEYS = ["driver", "connection", "table", "concurrency", "maxAttempts"]

/** `tasks.queue: { driver: "db", connection?, table?, concurrency?, maxAttempts? }`. */
function validateDbQueue(queue: Record<string, unknown>, problems: string[]): void {
  for (const key of Object.keys(queue))
    if (!DB_QUEUE_KEYS.includes(key)) problems.push(`tasks.queue.${key} is not an option of the db driver`)
  if (queue.driver !== "db") problems.push(`tasks.queue.driver must be "db" (got ${show(queue.driver)})`)
  if (queue.connection !== undefined && !(typeof queue.connection === "string" && queue.connection !== ""))
    problems.push(`tasks.queue.connection must be a connection name of db.connections (got ${show(queue.connection)})`)
  if (queue.table !== undefined && !(typeof queue.table === "string" && BINDING_NAME.test(queue.table)))
    problems.push(`tasks.queue.table must be a table name of A-Z, a-z, 0-9 and _ (got ${show(queue.table)})`)
  for (const key of ["concurrency", "maxAttempts"]) {
    const value = queue[key]
    if (value !== undefined && !(typeof value === "number" && Number.isSafeInteger(value) && value >= 1))
      problems.push(`tasks.queue.${key} must be a whole number from 1 (got ${show(value)})`)
  }
}

function validateTasks(at: (path: string) => unknown, problems: string[]): void {
  const tasks = at("tasks")
  if (tasks === undefined) return
  if (!isObject(tasks)) {
    problems.push(`tasks must be an object { http?, runOnStart?, queue? } (got ${show(tasks)})`)
    return
  }
  for (const key of Object.keys(tasks))
    if (key !== "http" && key !== "runOnStart" && key !== "queue") problems.push(`tasks.${key} is not an option`)
  const queue = tasks.queue
  if (queue !== undefined && !isObject(queue))
    problems.push(`tasks.queue must be an object { name, binding? } (got ${show(queue)})`)
  if (isObject(queue) && queue.driver !== undefined) validateDbQueue(queue, problems)
  else if (isObject(queue)) {
    for (const key of Object.keys(queue))
      if (key !== "name" && key !== "binding") problems.push(`tasks.queue.${key} is not an option`)
    if (!(typeof queue.name === "string" && QUEUE_NAME.test(queue.name) && queue.name.length <= 63))
      problems.push(`tasks.queue.name must be a queue name of a-z, 0-9, _ and - (got ${show(queue.name)})`)
    if (queue.binding !== undefined && !(typeof queue.binding === "string" && BINDING_NAME.test(queue.binding))) {
      problems.push(`tasks.queue.binding must be a binding name of A-Z, a-z, 0-9 and _ (got ${show(queue.binding)})`)
    }
  }
  const http = tasks.http
  if (http !== undefined) {
    const token = isObject(http) ? http.token : undefined
    if (isObject(http))
      for (const key of Object.keys(http)) if (key !== "token") problems.push(`tasks.http.${key} is not an option`)
    if (!isEnvRef(token) && !isRemovedSecret(token))
      problems.push(`tasks.http.token must be env("NAME"); a token in the config file ends up in the repository`)
  }
  const runOnStart = tasks.runOnStart
  if (
    runOnStart !== undefined &&
    !(Array.isArray(runOnStart) && runOnStart.every((name) => typeof name === "string"))
  ) {
    problems.push(`tasks.runOnStart must be a list of task names (got ${show(runOnStart)})`)
  }
}

/** The observability keys. */
function validateObservability(at: (path: string) => unknown, problems: string[]): void {
  const level = at("server.logLevel")
  if (level !== undefined && !LOG_LEVELS.includes(level as string))
    problems.push(`server.logLevel must be one of ${oneOf(LOG_LEVELS)} (got ${show(level)})`)
  const format = at("server.logFormat")
  if (format !== undefined && !LOG_FORMATS.includes(format as string))
    problems.push(`server.logFormat must be one of ${oneOf(LOG_FORMATS)} (got ${show(format)})`)
  const redact = at("server.logRedact")
  if (
    redact !== undefined &&
    !(Array.isArray(redact) && redact.every((name) => typeof name === "string" && name.length > 0))
  ) {
    problems.push(`server.logRedact must be an array of non-empty strings (got ${show(redact)})`)
  }
  const logOtlp = switchObject(
    "server.logOtlp",
    at("server.logOtlp"),
    ["endpoint", "headers", "timeout", "batch"],
    problems,
  )
  if (logOtlp) {
    checkOtlpFields("server.logOtlp", logOtlp, problems)
    if (logOtlp.batch !== undefined && !(isInteger(logOtlp.batch) && logOtlp.batch > 0))
      problems.push(`server.logOtlp.batch must be a positive integer (got ${show(logOtlp.batch)})`)
  }
  const header = at("server.requestIdHeader")
  if (header !== undefined && !(typeof header === "string" && HEADER_NAME.test(header)))
    problems.push(`server.requestIdHeader must be a header name (got ${show(header)})`)

  const requestLog = switchObject("server.requestLog", at("server.requestLog"), ["query", "assets", "skip"], problems)
  if (requestLog) {
    checkBoolean("server.requestLog.query", requestLog.query, problems)
    checkBoolean("server.requestLog.assets", requestLog.assets, problems)
    const skip = requestLog.skip
    if (skip !== undefined && !(Array.isArray(skip) && skip.every((entry) => typeof entry === "string")))
      problems.push(`server.requestLog.skip must be an array of path patterns (got ${show(skip)})`)
  }

  const tracing = switchObject(
    "server.tracing",
    at("server.tracing"),
    ["sample", "trustIncoming", "propagate", "serviceName", "otlp", "bodyTiming"],
    problems,
  )
  if (tracing) {
    checkRatio("server.tracing.sample", tracing.sample, problems)
    checkBoolean("server.tracing.trustIncoming", tracing.trustIncoming, problems)
    checkBoolean("server.tracing.bodyTiming", tracing.bodyTiming, problems)
    const propagate = tracing.propagate
    if (Array.isArray(propagate)) {
      for (const entry of propagate)
        if (!isOrigin(entry))
          problems.push(
            `server.tracing.propagate entry ${show(entry)} must be an origin such as ${JSON.stringify(originOf(entry))}`,
          )
    } else if (propagate !== undefined && typeof propagate !== "boolean") {
      problems.push(`server.tracing.propagate must be a boolean or an array of origins (got ${show(propagate)})`)
    }
    if (tracing.serviceName !== undefined && typeof tracing.serviceName !== "string")
      problems.push(`server.tracing.serviceName must be a string (got ${show(tracing.serviceName)})`)
    checkOtlp("server.tracing.otlp", tracing.otlp, problems)
  }

  const metrics = switchObject("server.metrics", at("server.metrics"), ["interval", "prometheus", "otlp"], problems)
  if (metrics) {
    const interval = metrics.interval
    if (interval !== undefined && !(isInteger(interval) && interval >= 1000))
      problems.push(`server.metrics.interval must be an integer of at least 1000 (got ${show(interval)})`)
    checkOtlp("server.metrics.otlp", metrics.otlp, problems)
    const prometheus = switchObject("server.metrics.prometheus", metrics.prometheus, ["path", "token"], problems)
    if (prometheus) {
      checkPath("server.metrics.prometheus.path", prometheus.path, problems)
      const token = prometheus.token
      if (token !== undefined && token !== false && !(typeof token === "string" && token.length > 0))
        problems.push(`server.metrics.prometheus.token must be a non-empty string or false (got ${show(token)})`)
    }
  }

  const health = switchObject("server.health", at("server.health"), ["path"], problems)
  if (health) checkPath("server.health.path", health.path, problems)

  const maintenance = switchObject("server.maintenance", at("server.maintenance"), ["storage"], problems)
  if (
    maintenance &&
    maintenance.storage !== undefined &&
    !(typeof maintenance.storage === "string" && maintenance.storage !== "")
  )
    problems.push(`server.maintenance.storage must be a storage mount name (got ${show(maintenance.storage)})`)

  const reports = switchObject(
    "server.clientReports",
    at("server.clientReports"),
    ["path", "errors", "vitals", "maxPerPage", "navigations", "chunks", "traces"],
    problems,
  )
  if (reports) {
    checkPath("server.clientReports.path", reports.path, problems)
    checkBoolean("server.clientReports.errors", reports.errors, problems)
    checkBoolean("server.clientReports.navigations", reports.navigations, problems)
    checkBoolean("server.clientReports.chunks", reports.chunks, problems)
    checkBoolean("server.clientReports.traces", reports.traces, problems)
    checkRatio("server.clientReports.vitals", reports.vitals, problems, true)
    const max = reports.maxPerPage
    if (max !== undefined && !(isInteger(max) && max > 0))
      problems.push(`server.clientReports.maxPerPage must be a positive integer (got ${show(max)})`)
  }
}

/** `dir`, folder names relative to `srcDir`. */
function dirProblems(dir: unknown, problems: string[]): void {
  if (dir === undefined) return
  if (!isObject(dir))
    return void problems.push(`dir must be an object { pages?, layouts?, middleware? } (got ${show(dir)})`)
  const folder = (value: unknown) => typeof value === "string" && value.trim() !== ""
  for (const key of Object.keys(dir))
    if (!["pages", "layouts", "middleware"].includes(key)) problems.push(`dir.${key} is not an option`)
  const pages = dir.pages
  if (pages !== undefined) {
    if (!(folder(pages) || (Array.isArray(pages) && pages.length > 0 && pages.every(folder))))
      problems.push(`dir.pages must be a folder name or a non-empty array of folder names (got ${show(pages)})`)
    else if (Array.isArray(pages)) {
      const twice = pages.find((entry, index) => pages.indexOf(entry) !== index)
      if (twice !== undefined) problems.push(`dir.pages lists ${JSON.stringify(twice)} twice`)
    }
  }
  for (const key of ["layouts", "middleware"]) {
    if (dir[key] !== undefined && !folder(dir[key]))
      problems.push(`dir.${key} must be a folder name (got ${show(dir[key])})`)
  }
}

/** Type and enum problems of the merged config, one line each. Defaults are valid, so a line always names a user value. */
function ignoreProblems(ignore: unknown, prefix: unknown): string[] {
  const problems: string[] = []
  if (ignore !== undefined) {
    if (!Array.isArray(ignore) || ignore.some((entry) => typeof entry !== "string"))
      problems.push(`ignore must be an array of glob strings (got ${show(ignore)})`)
    else
      for (const entry of ignore)
        if (entry === "" || entry === "!") problems.push(`ignore entry ${show(entry)} is empty`)
  }
  if (prefix !== undefined && !(typeof prefix === "string" && prefix !== ""))
    problems.push(`ignorePrefix must be a non-empty string (got ${show(prefix)})`)
  return problems
}

/** The first string of `modules`, as an entry or the module of a pair, with the import line to write in its place. */
export function stringModuleProblem(modules: unknown): string | undefined {
  if (!Array.isArray(modules)) return undefined
  for (const [index, entry] of modules.entries()) {
    const [at, value] = Array.isArray(entry) ? [`modules[${index}][0]`, entry[0]] : [`modules[${index}]`, entry]
    if (typeof value === "string")
      return `${at} is ${JSON.stringify(value)}, a string; import the module and list it: import ${importName(value)} from ${JSON.stringify(value)}`
  }
  return undefined
}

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

  checkBoolean("agentRules", at("agentRules"), problems)
  const ssr = at("ssr")
  if (ssr !== undefined && typeof ssr !== "boolean" && ssr !== "data-only")
    problems.push(`ssr must be true, false or "data-only" (got ${show(ssr)})`)
  for (const path of [
    "app.cookieStore",
    "app.restoreState",
    "app.offlineRetry",
    "app.caseSensitive",
    "build.minify",
    "build.bytecode",
    "build.sourcemapIgnoreList",
    "build.compileHints",
    "build.minifyHtml",
    "build.cache",
    "build.extractAsyncDataHandlers",
    "server.trustProxy",
    "server.serverTiming",
    "server.asyncContext",
    "prerender.crawl",
    "prerender.failOnError",
    "prerender.staticPages",
    "prerender.sharedData",
    "prerender.cache",
  ]) {
    const value = at(path)
    if (value !== undefined && typeof value !== "boolean")
      problems.push(`${path} must be a boolean (got ${show(value)})`)
  }
  dirProblems(at("dir"), problems)
  const cacheDir = at("cacheDir")
  if (cacheDir !== undefined && (typeof cacheDir !== "string" || cacheDir === ""))
    problems.push(`cacheDir must be a non-empty string (got ${show(cacheDir)})`)

  const compress = at("build.compressPublic")
  if (isObject(compress)) {
    for (const key of Object.keys(compress))
      if (!CODINGS.includes(key)) problems.push(`build.compressPublic.${key} is not a coding; use gzip, brotli or zstd`)
    if (Object.entries(compress).some(([key, value]) => CODINGS.includes(key) && typeof value !== "boolean")) {
      problems.push(`build.compressPublic must be a boolean or { gzip?, brotli?, zstd? } (got ${show(compress)})`)
    }
  } else if (compress !== undefined && typeof compress !== "boolean") {
    problems.push(`build.compressPublic must be a boolean or { gzip?, brotli?, zstd? } (got ${show(compress)})`)
  }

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

  const logLevel = at("logLevel")
  if (logLevel !== undefined && !LOG_LEVELS.includes(logLevel as string))
    problems.push(`logLevel must be one of ${oneOf(LOG_LEVELS)} (got ${show(logLevel)})`)
  const debug = at("debug")
  if (isObject(debug)) {
    for (const [key, value] of Object.entries(debug)) {
      if (DEBUG_KEYS.includes(key)) checkBoolean(`debug.${key}`, value, problems)
      else problems.push(`debug.${key} is not an option`)
    }
  } else if (debug !== undefined && typeof debug !== "boolean")
    problems.push(`debug must be a boolean or { hooks?, templates?, modules? } (got ${show(debug)})`)
  const port = at("devServer.port")
  if (port !== undefined && !(isInteger(port) && port >= 0 && port <= 65535))
    problems.push(`devServer.port must be an integer from 0 to 65535 (got ${show(port)})`)
  const open = at("devServer.open")
  if (
    open !== undefined &&
    typeof open !== "boolean" &&
    !(typeof open === "string" && open.startsWith("/") && !open.startsWith("//"))
  )
    problems.push(`devServer.open must be a boolean or a path starting with "/" (got ${show(open)})`)
  const devHttps = at("devServer.https")
  if (devHttps !== undefined && typeof devHttps !== "boolean" && !isObject(devHttps))
    problems.push(`devServer.https must be a boolean or { key, cert, ca?, passphrase? } (got ${show(devHttps)})`)
  checkBoolean("devServer.prefetch", at("devServer.prefetch"), problems)
  checkBoolean("devServer.tasks", at("devServer.tasks"), problems)
  checkBoolean("devServer.hmr", at("devServer.hmr"), problems)
  checkBoolean("devServer.timing", at("devServer.timing"), problems)
  checkBoolean("devServer.ssrLogs", at("devServer.ssrLogs"), problems)
  const logFetches = at("devServer.logFetches")
  if (
    logFetches !== undefined &&
    typeof logFetches !== "boolean" &&
    !(isObject(logFetches) && typeof logFetches.fullUrl === "boolean")
  )
    problems.push(`devServer.logFetches must be a boolean or { fullUrl: boolean } (got ${show(logFetches)})`)
  const indicator = at("devServer.indicator")
  if (indicator !== undefined && indicator !== false) {
    if (!isObject(indicator))
      problems.push(`devServer.indicator must be false or { position } (got ${show(indicator)})`)
    else if (
      indicator.position !== undefined &&
      indicator.position !== "bottom-left" &&
      indicator.position !== "bottom-right"
    )
      problems.push(
        `devServer.indicator.position must be "bottom-left" or "bottom-right" (got ${show(indicator.position)})`,
      )
  }
  const forwardConsole = at("devServer.console")
  if (
    forwardConsole !== undefined &&
    typeof forwardConsole !== "boolean" &&
    forwardConsole !== "warn" &&
    forwardConsole !== "error"
  )
    problems.push(`devServer.console must be true, false, "warn" or "error" (got ${show(forwardConsole)})`)
  const hydrationMismatch = at("devServer.hydrationMismatch")
  if (hydrationMismatch !== undefined && !isHydrationMismatchMode(hydrationMismatch))
    problems.push(`devServer.hydrationMismatch must be "overlay", "console" or false (got ${show(hydrationMismatch)})`)
  checkBoolean("devServer.inspect", at("devServer.inspect"), problems)
  checkBoolean("devServer.mcp", at("devServer.mcp"), problems)
  checkBoolean("devServer.chromeWorkspace", at("devServer.chromeWorkspace"), problems)
  checkBoolean("devServer.updateCheck", at("devServer.updateCheck"), problems)
  const slowWarning = at("devServer.slowWarning")
  if (
    slowWarning !== undefined &&
    slowWarning !== false &&
    !(typeof slowWarning === "number" && Number.isFinite(slowWarning) && slowWarning > 0)
  )
    problems.push(`devServer.slowWarning must be a positive number of milliseconds or false (got ${show(slowWarning)})`)
  const poll = at("devServer.watch.poll")
  if (poll !== undefined && poll !== false && !(typeof poll === "number" && Number.isInteger(poll) && poll >= 50))
    problems.push(`devServer.watch.poll must be an integer of at least 50 milliseconds or false (got ${show(poll)})`)
  const warmup = at("devServer.warmup")
  if (warmup !== undefined && !(Array.isArray(warmup) && warmup.every((entry) => typeof entry === "string")))
    problems.push(`devServer.warmup must be an array of paths (got ${showJson(warmup)})`)
  else if (warmup !== undefined)
    for (const entry of warmup as string[])
      if (!entry.startsWith("/") || entry.startsWith("//"))
        problems.push(`devServer.warmup entry ${show(entry)} must start with "/"`)
  validateTasks(at, problems)
  validateDevHandlers(at("devServer.handlers"), problems)
  for (const path of ["devServer.allowedHosts", "server.allowedHosts"]) {
    const allowedHosts = at(path)
    if (allowedHosts === undefined || allowedHosts === true) continue
    if (!(
      Array.isArray(allowedHosts) && allowedHosts.every((entry) => typeof entry === "string" && entry.length > 0)
    )) {
      problems.push(`${path} must be true or an array of host names (got ${show(allowedHosts)})`)
    } else {
      for (const entry of allowedHosts)
        if (!HOST_NAME.test(entry))
          problems.push(`${path} entry ${show(entry)} must be a host name, such as "a.example.com" or ".example.com"`)
    }
  }
  const linkProtocols = at("app.linkProtocols")
  if (linkProtocols !== undefined) {
    const bad = Array.isArray(linkProtocols)
      ? linkProtocols.find((entry) => typeof entry !== "string" || !LINK_PROTOCOL.test(entry.toLowerCase()))
      : linkProtocols
    if (bad !== undefined)
      problems.push(`app.linkProtocols must be an array of URL schemes without ":" (got ${show(bad)})`)
  }
  const teleportId = at("app.teleportId")
  if (teleportId !== undefined && !(typeof teleportId === "string" && teleportId.length > 0))
    problems.push(`app.teleportId must be a non-empty string (got ${show(teleportId)})`)
  const teleportTag = at("app.teleportTag")
  if (teleportTag !== undefined && !(typeof teleportTag === "string" && TAG_NAME.test(teleportTag)))
    problems.push(`app.teleportTag must be an HTML tag name (got ${show(teleportTag)})`)
  const teleportAttrs = at("app.teleportAttrs")
  if (teleportAttrs !== undefined) {
    if (!isObject(teleportAttrs))
      problems.push(`app.teleportAttrs must be an object of strings (got ${show(teleportAttrs)})`)
    else {
      for (const [name, value] of Object.entries(teleportAttrs)) {
        if (name === "id") problems.push("app.teleportAttrs.id is set by app.teleportId")
        else if (!ATTRIBUTE_NAME.test(name))
          problems.push(`app.teleportAttrs key ${show(name)} must be an attribute name`)
        else if (typeof value !== "string")
          problems.push(`app.teleportAttrs.${name} must be a string (got ${show(value)})`)
      }
    }
  }
  const rootTag = at("app.rootTag")
  if (rootTag !== undefined) {
    if (!(typeof rootTag === "string" && TAG_NAME.test(rootTag)))
      problems.push(`app.rootTag must be an HTML tag name (got ${show(rootTag)})`)
    else if (NOT_AN_APP_ROOT.has(rootTag)) problems.push(`app.rootTag ${show(rootTag)} cannot hold an app`)
  }
  const rootAttrs = at("app.rootAttrs")
  if (rootAttrs !== undefined) {
    if (!isObject(rootAttrs)) problems.push(`app.rootAttrs must be an object of strings (got ${show(rootAttrs)})`)
    else {
      for (const [name, value] of Object.entries(rootAttrs)) {
        if (name === "id") problems.push("app.rootAttrs.id is set by app.rootId")
        else if (!ATTRIBUTE_NAME.test(name)) problems.push(`app.rootAttrs key ${show(name)} must be an attribute name`)
        else if (typeof value !== "string") problems.push(`app.rootAttrs.${name} must be a string (got ${show(value)})`)
      }
    }
  }
  const spaLoadingTemplate = at("app.spaLoadingTemplate")
  if (
    spaLoadingTemplate !== undefined &&
    spaLoadingTemplate !== false &&
    !(typeof spaLoadingTemplate === "string" && spaLoadingTemplate.length > 0)
  )
    problems.push(`app.spaLoadingTemplate must be a file path or false (got ${show(spaLoadingTemplate)})`)
  const spaLoader = at("app.spaLoader")
  if (spaLoader !== undefined) {
    if (!isObject(spaLoader)) problems.push(`app.spaLoader must be an object (got ${show(spaLoader)})`)
    else {
      const { location, tag, attrs } = spaLoader
      if (location !== undefined && location !== "body" && location !== "within")
        problems.push(`app.spaLoader.location must be "body" or "within" (got ${show(location)})`)
      if (tag !== undefined && !(typeof tag === "string" && TAG_NAME.test(tag) && !NOT_AN_APP_ROOT.has(tag)))
        problems.push(
          `app.spaLoader.tag must be a lower-case HTML element name that is not void or raw text (got ${show(tag)})`,
        )
      if (attrs !== undefined) {
        if (!isObject(attrs)) problems.push(`app.spaLoader.attrs must be an object of strings (got ${show(attrs)})`)
        else {
          for (const [name, value] of Object.entries(attrs)) {
            if (name === "id") problems.push("app.spaLoader.attrs.id is set by Hamur")
            else if (!ATTRIBUTE_NAME.test(name))
              problems.push(`app.spaLoader.attrs key ${show(name)} must be an attribute name`)
            else if (typeof value !== "string")
              problems.push(`app.spaLoader.attrs.${name} must be a string (got ${show(value)})`)
          }
        }
      }
    }
  }
  const importMap = at("app.importMap")
  if (importMap !== undefined) {
    if (!isObject(importMap)) problems.push(`app.importMap must be an object of strings (got ${show(importMap)})`)
    else {
      for (const [key, value] of Object.entries(importMap)) {
        if (key === "") problems.push("app.importMap key must not be empty")
        else if (key.startsWith("#hamur-") || (typeof config.appId === "string" && key.startsWith(`#${config.appId}-`)))
          problems.push(`app.importMap key ${show(key)} is reserved for Hamur's chunks`)
        if (!(
          typeof value === "string" &&
          (value.startsWith("/") && !value.startsWith("//") ? true : /^https:\/\/[^\s/]/.test(value))
        ))
          problems.push(
            `app.importMap[${show(key)}] must be an absolute https: URL or a path starting with "/" (got ${show(value)})`,
          )
      }
    }
  }
  const passwordHash = at("server.passwordHash")
  if (passwordHash !== undefined && !isObject(passwordHash))
    problems.push(`server.passwordHash must be an object (got ${show(passwordHash)})`)
  const passwordAlgorithm = at("server.passwordHash.algorithm")
  if (passwordAlgorithm !== undefined && !PASSWORD_ALGORITHMS.includes(passwordAlgorithm as string))
    problems.push(`server.passwordHash.algorithm must be ${list(PASSWORD_ALGORITHMS)} (got ${show(passwordAlgorithm)})`)
  const iterations = at("server.passwordHash.iterations")
  if (iterations !== undefined) {
    if (passwordAlgorithm === "argon2id") problems.push("server.passwordHash.iterations is read for pbkdf2-sha256 only")
    else if (!(isInteger(iterations) && iterations >= 600_000 && iterations <= 10_000_000))
      problems.push(
        `server.passwordHash.iterations must be an integer from 600000 to 10000000 (got ${show(iterations)})`,
      )
  }
  for (const path of ["server.maxBodySize", "server.maxRequestBodySize", "prerender.concurrency"]) {
    const value = at(path)
    if (value !== undefined && !(isInteger(value) && value > 0))
      problems.push(`${path} must be a positive integer (got ${show(value)})`)
  }
  const workers = at("prerender.workers")
  if (workers !== undefined && workers !== "auto" && !(isInteger(workers) && workers > 0))
    problems.push(`prerender.workers must be a positive integer or "auto" (got ${show(workers)})`)

  const fallbackProxy = at("server.fallbackProxy")
  if (fallbackProxy !== undefined && !isHttpUrl(fallbackProxy))
    problems.push(`server.fallbackProxy must be an absolute http: or https: URL (got ${show(fallbackProxy)})`)
  const staticRoutesMax = at("server.staticRoutesMax")
  if (staticRoutesMax !== undefined && !(isInteger(staticRoutesMax) && staticRoutesMax >= 0))
    problems.push(`server.staticRoutesMax must be a non-negative integer of bytes (got ${show(staticRoutesMax)})`)

  const node = at("node")
  if (node !== undefined && !isObject(node)) problems.push(`node must be an object (got ${show(node)})`)
  const cloudflare = at("cloudflare")
  if (cloudflare !== undefined && !isObject(cloudflare))
    problems.push(`cloudflare must be an object (got ${show(cloudflare)})`)
  const cloudflareEnv = at("cloudflare.env")
  if (cloudflareEnv !== undefined && !(typeof cloudflareEnv === "string" && cloudflareEnv !== ""))
    problems.push(`cloudflare.env must be a non-empty string (got ${show(cloudflareEnv)})`)
  const cloudflareWebsocket = at("cloudflare.websocket")
  if (cloudflareWebsocket !== undefined && cloudflareWebsocket !== "durable" && cloudflareWebsocket !== "worker")
    problems.push(`cloudflare.websocket must be "durable" or "worker" (got ${show(cloudflareWebsocket)})`)
  const cloudflareDevBindings = at("cloudflare.devBindings")
  if (cloudflareDevBindings !== undefined && typeof cloudflareDevBindings !== "boolean")
    problems.push(`cloudflare.devBindings must be a boolean (got ${show(cloudflareDevBindings)})`)
  const cloudflareObservability = at("cloudflare.observability")
  if (cloudflareObservability !== undefined && typeof cloudflareObservability !== "boolean")
    problems.push(`cloudflare.observability must be a boolean (got ${show(cloudflareObservability)})`)
  const runWorkerFirst = at("cloudflare.runWorkerFirst")
  if (
    runWorkerFirst !== undefined &&
    runWorkerFirst !== true &&
    !(Array.isArray(runWorkerFirst) && runWorkerFirst.every((item) => typeof item === "string" && /^!?\//.test(item)))
  ) {
    problems.push(
      `cloudflare.runWorkerFirst must be true or an array of patterns that start with "/" or "!/" (got ${show(runWorkerFirst)})`,
    )
  }
  const cloudflareBindings = at("cloudflare.bindings")
  if (cloudflareBindings !== undefined) {
    if (!isObject(cloudflareBindings))
      problems.push(`cloudflare.bindings must be an object of bindings (got ${show(cloudflareBindings)})`)
    else {
      for (const [name, binding] of Object.entries(cloudflareBindings)) {
        if (!isObject(binding)) problems.push(`cloudflare.bindings.${name} must be an object (got ${show(binding)})`)
        else if (binding.id !== undefined && !(typeof binding.id === "string" && binding.id !== ""))
          problems.push(`cloudflare.bindings.${name}.id must be a non-empty string (got ${show(binding.id)})`)
      }
    }
  }
  const cloudflarePages = at("cloudflarePages")
  if (cloudflarePages !== undefined && !isObject(cloudflarePages))
    problems.push(`cloudflarePages must be an object (got ${show(cloudflarePages)})`)
  const pagesRoutes = at("cloudflarePages.routes")
  if (pagesRoutes !== undefined) {
    if (!isObject(pagesRoutes)) problems.push(`cloudflarePages.routes must be an object (got ${show(pagesRoutes)})`)
    else {
      for (const side of ["include", "exclude"]) {
        const list = pagesRoutes[side]
        if (
          list !== undefined &&
          !(Array.isArray(list) && list.every((item) => typeof item === "string" && item.startsWith("/")))
        ) {
          problems.push(
            `cloudflarePages.routes.${side} must be an array of paths that start with "/" (got ${show(list)})`,
          )
        }
      }
    }
  }
  const bunCompile = at("bunCompile")
  if (bunCompile !== undefined && !isObject(bunCompile))
    problems.push(`bunCompile must be an object (got ${show(bunCompile)})`)
  else if (bunCompile) {
    for (const key of Object.keys(bunCompile))
      if (key !== "target" && key !== "name") problems.push(`bunCompile.${key} is not an option`)
    if (
      bunCompile.target !== undefined &&
      !(typeof bunCompile.target === "string" && COMPILE_TARGET.test(bunCompile.target))
    )
      problems.push(`bunCompile.target ${show(bunCompile.target)} is not a Bun compile target`)
    if (
      bunCompile.name !== undefined &&
      !(
        typeof bunCompile.name === "string" &&
        /^[^/\\\0]+$/.test(bunCompile.name) &&
        bunCompile.name !== "." &&
        bunCompile.name !== ".."
      )
    ) {
      problems.push(`bunCompile.name must be a file name without "/" or "\\" (got ${show(bunCompile.name)})`)
    }
  }
  const awsLambda = at("awsLambda")
  if (awsLambda !== undefined && !isObject(awsLambda))
    problems.push(`awsLambda must be an object (got ${show(awsLambda)})`)
  else if (awsLambda) {
    for (const key of Object.keys(awsLambda))
      if (key !== "streaming") problems.push(`awsLambda.${key} is not an option`)
    if (awsLambda.streaming !== undefined && typeof awsLambda.streaming !== "boolean")
      problems.push(`awsLambda.streaming must be a boolean (got ${show(awsLambda.streaming)})`)
  }
  const gitlabPages = at("gitlabPages")
  if (gitlabPages !== undefined && !isObject(gitlabPages))
    problems.push(`gitlabPages must be an object (got ${show(gitlabPages)})`)
  else if (gitlabPages) {
    for (const key of Object.keys(gitlabPages))
      if (key !== "publicDir") problems.push(`gitlabPages.${key} is not an option`)
    if (gitlabPages.publicDir !== undefined && typeof gitlabPages.publicDir !== "boolean")
      problems.push(`gitlabPages.publicDir must be a boolean (got ${show(gitlabPages.publicDir)})`)
  }
  const firebase = at("firebase")
  if (firebase !== undefined && !isObject(firebase)) problems.push(`firebase must be an object (got ${show(firebase)})`)
  else if (firebase) {
    for (const key of Object.keys(firebase)) if (key !== "appHosting") problems.push(`firebase.${key} is not an option`)
    const appHosting = firebase.appHosting
    if (appHosting !== undefined && !isObject(appHosting))
      problems.push(`firebase.appHosting must be an object (got ${show(appHosting)})`)
    else if (appHosting) {
      if ("runCommand" in appHosting)
        problems.push("firebase.appHosting.runCommand is not an option: the build writes it")
      for (const key of Object.keys(appHosting))
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(key))
          problems.push(`firebase.appHosting.${key} is not a key name (letters, digits and _)`)
    }
  }
  const traceInclude = at("build.traceInclude")
  if (traceInclude !== undefined) {
    if (!Array.isArray(traceInclude) || !traceInclude.every((glob) => typeof glob === "string" && glob !== "")) {
      problems.push(`build.traceInclude must be an array of globs (got ${show(traceInclude)})`)
    } else {
      for (const glob of traceInclude) {
        if (glob.startsWith("/") || /^[A-Za-z]:/.test(glob) || glob.split(/[\\/]/).includes(".."))
          problems.push(`build.traceInclude ${show(glob)} must be relative to the project root and stay inside it`)
      }
    }
  }
  const inlineLimit = at("build.assetsInlineLimit")
  if (inlineLimit !== undefined && !(isInteger(inlineLimit) && inlineLimit >= 0))
    problems.push(`build.assetsInlineLimit must be a non-negative integer (got ${show(inlineLimit)})`)
  const inlineStyles = at("build.inlineStyles")
  if (inlineStyles !== undefined && !(isInteger(inlineStyles) && inlineStyles >= 0))
    problems.push(`build.inlineStyles must be a non-negative integer (got ${show(inlineStyles)})`)
  const cssModules = at("build.cssModules")
  if (cssModules !== undefined && !isObject(cssModules))
    problems.push(`build.cssModules must be an object (got ${show(cssModules)})`)
  else if (cssModules) {
    for (const key of Object.keys(cssModules))
      if (key !== "localsConvention" && key !== "generateScopedName")
        problems.push(`build.cssModules.${key} is not an option; use localsConvention or generateScopedName`)
    const { localsConvention, generateScopedName } = cssModules
    if (
      localsConvention !== undefined &&
      !(localsConvention === "asIs" || localsConvention === "camelCase" || localsConvention === "camelCaseOnly")
    ) {
      problems.push(
        `build.cssModules.localsConvention must be "asIs", "camelCase" or "camelCaseOnly" (got ${show(localsConvention)})`,
      )
    }
    if (
      generateScopedName !== undefined &&
      !(
        typeof generateScopedName === "string" &&
        /\[(local|hash)\]/.test(generateScopedName) &&
        /^(?:[A-Za-z0-9_-]|\[(?:name|local|hash)\])+$/.test(generateScopedName)
      )
    ) {
      problems.push(
        `build.cssModules.generateScopedName must be a template such as "[name]_[local]_[hash]": [name], [local] and [hash] with letters, digits, _ and -, holding [local] or [hash] (got ${show(generateScopedName)})`,
      )
    }
  }
  const hashSalt = at("build.hashSalt")
  if (hashSalt !== undefined && typeof hashSalt !== "string")
    problems.push(`build.hashSalt must be a string (got ${show(hashSalt)})`)
  for (const key of ["chunkSizeWarningLimit", "minChunkSize"] as const) {
    const value = at(`build.${key}`)
    if (value !== undefined && !(isInteger(value) && value >= 0))
      problems.push(`build.${key} must be a non-negative integer (got ${show(value)})`)
  }
  const license = at("build.license")
  if (license !== undefined && typeof license !== "boolean") {
    if (!isObject(license))
      problems.push(`build.license must be a boolean or { fileName?, includeServer? } (got ${show(license)})`)
    else {
      for (const key of Object.keys(license))
        if (key !== "fileName" && key !== "includeServer")
          problems.push(`build.license.${key} is not an option; use fileName or includeServer`)
      const fileName = license.fileName
      if (
        fileName !== undefined &&
        !(typeof fileName === "string" && /^[^/\\]+$/.test(fileName) && fileName !== "." && fileName !== "..")
      )
        problems.push(`build.license.fileName must be a file name such as "licenses.json" (got ${show(fileName)})`)
      if (license.includeServer !== undefined && typeof license.includeServer !== "boolean")
        problems.push(`build.license.includeServer must be a boolean (got ${show(license.includeServer)})`)
    }
  }
  const assetsInclude = at("build.assetsInclude")
  if (assetsInclude !== undefined) {
    if (!Array.isArray(assetsInclude))
      problems.push(`build.assetsInclude must be an array of extensions (got ${show(assetsInclude)})`)
    else {
      for (const entry of assetsInclude) {
        if (typeof entry !== "string" || !/^[a-z0-9]+$/.test(entry))
          problems.push(`build.assetsInclude entries are extensions without a dot (got ${show(entry)})`)
        else if (BUN_LOADER_EXTENSIONS.has(entry))
          problems.push(
            `build.assetsInclude cannot list ${show(entry)}: Bun loads .${entry} files itself; import one with ?url for its URL`,
          )
      }
    }
  }
  const conditions = at("build.conditions")
  if (conditions !== undefined) {
    if (!isObject(conditions)) problems.push(`build.conditions must be an object (got ${show(conditions)})`)
    else {
      for (const side of ["client", "server"]) {
        const list = conditions[side]
        if (
          list !== undefined &&
          !(Array.isArray(list) && list.every((entry) => typeof entry === "string" && entry !== ""))
        )
          problems.push(`build.conditions.${side} must be an array of strings (got ${show(list)})`)
      }
    }
  }
  const dedupe = at("build.dedupe")
  if (dedupe !== undefined) {
    if (!Array.isArray(dedupe)) problems.push(`build.dedupe must be an array of package names (got ${show(dedupe)})`)
    else
      for (const entry of dedupe)
        if (typeof entry !== "string" || !/^(?:@[a-z0-9~._-]+\/)?[a-z0-9~._-]+$/.test(entry))
          problems.push(`build.dedupe entries are package names (got ${show(entry)})`)
  }
  const features = at("build.features")
  if (features !== undefined) {
    if (!Array.isArray(features)) problems.push(`build.features must be an array of strings (got ${show(features)})`)
    else
      for (const entry of features)
        if (typeof entry !== "string" || !/^\S+$/.test(entry))
          problems.push(`build.features entries are non-empty strings without spaces (got ${show(entry)})`)
  }
  const optimizeImports = at("build.optimizeImports")
  if (optimizeImports !== undefined) {
    if (!Array.isArray(optimizeImports))
      problems.push(`build.optimizeImports must be an array of package names (got ${show(optimizeImports)})`)
    else
      for (const entry of optimizeImports)
        if (typeof entry !== "string" || !/^(?:@[a-z0-9~._-]+\/)?[a-z0-9~._-]+$/.test(entry))
          problems.push(`build.optimizeImports entries are package names (got ${show(entry)})`)
  }
  const drop = at("build.drop")
  if (drop !== undefined) {
    if (!isObject(drop)) problems.push(`build.drop must be an object (got ${show(drop)})`)
    else {
      for (const side of ["client", "server"]) {
        const list = drop[side]
        if (list === undefined) continue
        if (!Array.isArray(list)) {
          problems.push(`build.drop.${side} must be an array of strings (got ${show(list)})`)
          continue
        }
        for (const entry of list) {
          if (
            typeof entry !== "string" ||
            !(entry === "debugger" || /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*$/.test(entry))
          )
            problems.push(
              `build.drop.${side} entries are "debugger" or a name such as "console" or "console.log" (got ${show(entry)})`,
            )
          else if (side === "server" && SERVER_LOGGER_CALLS.includes(entry))
            problems.push(
              `build.drop.server cannot drop ${show(entry)}: the server logger writes through console.log, console.warn and console.error; drop "console.debug" or set server.logLevel`,
            )
        }
      }
    }
  }
  const worker = at("build.worker")
  if (worker !== undefined) {
    if (!isObject(worker)) problems.push(`build.worker must be an object (got ${show(worker)})`)
    else if (
      worker.plugins !== undefined &&
      !(
        Array.isArray(worker.plugins) &&
        worker.plugins.every(
          (entry) => isObject(entry) && typeof entry.name === "string" && typeof entry.setup === "function",
        )
      )
    ) {
      problems.push(`build.worker.plugins must be an array of Bun plugins (got ${show(worker.plugins)})`)
    }
  }
  for (const side of ["client", "server"]) {
    const protection = at(`build.importProtection.${side}`)
    if (protection === undefined) continue
    if (!isObject(protection))
      problems.push(`build.importProtection.${side} must be an object (got ${show(protection)})`)
    else if (
      protection.deny !== undefined &&
      !(
        Array.isArray(protection.deny) &&
        protection.deny.every((entry) => typeof entry === "string" || entry instanceof RegExp)
      )
    ) {
      problems.push(
        `build.importProtection.${side}.deny must be an array of strings and RegExps (got ${show(protection.deny)})`,
      )
    }
  }
  checkBoolean("build.typecheck", at("build.typecheck"), problems)
  const bundles = at("build.serverBundles")
  if (bundles !== undefined) {
    if (!isObject(bundles))
      problems.push(`build.serverBundles must be an object of branch ids to page patterns (got ${show(bundles)})`)
    else {
      for (const [id, patterns] of Object.entries(bundles)) {
        if (!SERVER_BUNDLE_ID.test(id)) problems.push(`build.serverBundles.${id} must match ${SERVER_BUNDLE_ID}`)
        if (!Array.isArray(patterns) || !patterns.every((pattern) => typeof pattern === "string"))
          problems.push(`build.serverBundles.${id} must be an array of route patterns (got ${show(patterns)})`)
        else {
          for (const pattern of patterns) {
            const problem = routeRulePatternProblem(pattern)
            if (problem) problems.push(`build.serverBundles.${id}: ${problem}`)
          }
        }
      }
    }
  }
  for (const path of ["node.requestTimeout", "node.headersTimeout"]) {
    const value = at(path)
    if (value !== undefined && !(isInteger(value) && value >= 0))
      problems.push(`${path} must be a non-negative integer in ms (got ${show(value)})`)
  }
  const maxConnections = at("node.maxConnections")
  if (maxConnections !== undefined && !(isInteger(maxConnections) && maxConnections > 0))
    problems.push(`node.maxConnections must be a positive integer (got ${show(maxConnections)})`)
  const clusterSize = at("node.cluster")
  if (clusterSize !== undefined && clusterSize !== "auto" && !(isInteger(clusterSize) && clusterSize > 0))
    problems.push(`node.cluster must be a positive integer or "auto" (got ${show(clusterSize)})`)
  const requestTimeout = at("node.requestTimeout")
  const headersTimeout = at("node.headersTimeout")
  if (isInteger(requestTimeout) && isInteger(headersTimeout) && requestTimeout > 0 && headersTimeout > requestTimeout) {
    problems.push(
      `node.headersTimeout must not be above node.requestTimeout (got ${headersTimeout} > ${requestTimeout})`,
    )
  }

  for (const [path, allowed] of [
    ["build.sourcemap", SOURCEMAPS],
    ["build.clientBundle", CLIENT_BUNDLES],
    ["app.trailingSlash", TRAILING_SLASH],
    ["app.history", HISTORIES],
    ["app.notFoundMode", NOT_FOUND_MODES],
    ["app.routeDiscovery", ROUTE_DISCOVERIES],
  ] as const) {
    const value = at(path)
    if (value !== undefined && !allowed.includes(value as string))
      problems.push(`${path} must be ${list(allowed)} (got ${show(value)})`)
  }
  if (at("app.history") === "hash" && at("ssr") !== false) problems.push('app.history "hash" needs ssr: false')

  for (const [path, allowed] of [
    ["build.sri", SRI_ALGORITHMS],
    ["app.crossOrigin", CROSS_ORIGIN],
  ] as const) {
    const value = at(path)
    if (value !== undefined && value !== false && !allowed.includes(value as string))
      problems.push(
        `${path} must be ${allowed.map((entry) => JSON.stringify(entry)).join(", ")} or false (got ${show(value)})`,
      )
  }

  checkBoolean("app.prefetchPreloadTags", at("app.prefetchPreloadTags"), problems)

  const webManifest = at("app.manifest")
  if (webManifest !== undefined && webManifest !== false && !isObject(webManifest))
    problems.push(`app.manifest must be an object or false (got ${show(webManifest)})`)

  const baseURL = at("app.baseURL")
  if (baseURL !== undefined && (typeof baseURL !== "string" || /^[a-z][a-z\d+.-]*:|^\/\/|[?#]/i.test(baseURL))) {
    problems.push(`app.baseURL must be a path such as "/docs/" (got ${show(baseURL)})`)
  }
  for (const path of ["app.data.staleTime", "app.data.gcTime"]) {
    const value = at(path)
    if (value !== undefined && !(typeof value === "number" && Number.isFinite(value) && value >= 0))
      problems.push(`${path} must be a finite number of milliseconds, 0 or more (got ${show(value)})`)
  }
  const staleReload = at("app.data.staleReload")
  if (staleReload !== undefined && staleReload !== "blocking" && staleReload !== "background")
    problems.push(`app.data.staleReload must be "blocking" or "background" (got ${show(staleReload)})`)
  const onFocus = at("app.data.refreshOnFocus")
  if (
    onFocus !== undefined &&
    onFocus !== false &&
    !(typeof onFocus === "number" && Number.isFinite(onFocus) && onFocus >= 0)
  ) {
    problems.push(
      `app.data.refreshOnFocus must be false or a finite number of milliseconds, 0 or more (got ${show(onFocus)})`,
    )
  }
  checkBoolean("app.data.refreshOnReconnect", at("app.data.refreshOnReconnect"), problems)
  const scripts = at("app.scripts")
  if (scripts !== undefined && typeof scripts !== "boolean")
    problems.push(`app.scripts must be true or false (got ${show(scripts)})`)
  const asyncData = at("app.asyncData")
  if (asyncData !== undefined && !isObject(asyncData))
    problems.push(`app.asyncData must be an object such as { pendingWhenIdle: true } (got ${show(asyncData)})`)
  const pendingWhenIdle = at("app.asyncData.pendingWhenIdle")
  if (pendingWhenIdle !== undefined && typeof pendingWhenIdle !== "boolean")
    problems.push(`app.asyncData.pendingWhenIdle must be true or false (got ${show(pendingWhenIdle)})`)
  for (const path of ["app.pageTransition", "app.layoutTransition"]) transitionProblems(path, at(path), problems)
  viewTransitionProblems(at("app.viewTransition"), problems)
  keepaliveProblems(at("app.keepalive"), problems)
  navigationProblems(at("app.navigation"), problems)
  updateProblems(at("app.update"), problems)
  const chunkErrors = at("app.chunkErrors")
  if (chunkErrors !== undefined && !CHUNK_ERRORS.includes(chunkErrors as string))
    problems.push(`app.chunkErrors must be ${list(CHUNK_ERRORS)} (got ${show(chunkErrors)})`)
  routeAnnouncerProblems(at("app.routeAnnouncer"), problems)
  linkProblems(at("app.link"), problems)
  speculationRulesProblems(at("app.speculationRules"), problems)
  const bots = at("app.htmlLimitedBots")
  if (bots !== undefined && bots !== false && !(bots instanceof RegExp))
    problems.push(`app.htmlLimitedBots must be a RegExp or false (got ${show(bots)})`)
  else if (bots instanceof RegExp && (bots.global || bots.sticky))
    problems.push(
      `app.htmlLimitedBots must not use the g or y flag, which makes each test start where the last one ended (got ${String(bots)})`,
    )
  const streamTimeout = at("app.streamTimeout")
  if (streamTimeout !== undefined && !(Number.isSafeInteger(streamTimeout) && (streamTimeout as number) > 0))
    problems.push(`app.streamTimeout must be a positive integer of milliseconds (got ${show(streamTimeout)})`)
  const assetsDir = at("app.buildAssetsDir")
  if (assetsDir !== undefined && typeof assetsDir !== "string")
    problems.push(`app.buildAssetsDir must be a path such as "/_hamur/" (got ${show(assetsDir)})`)
  const cdnURL = at("app.cdnURL")
  if (cdnURL !== undefined && cdnURL !== "" && cdnURLOf(cdnURL) === undefined)
    problems.push(cdnURLError("app.cdnURL", cdnURL))
  const origin = at("app.origin")
  if (origin !== undefined && siteOrigin(origin) === undefined) problems.push(originError("app.origin", origin))

  const routes = at("prerender.routes")
  if (routes !== undefined && typeof routes !== "function") {
    if (!Array.isArray(routes))
      problems.push(
        `prerender.routes must be an array of paths starting with "/" or a function returning one (got ${show(routes)})`,
      )
    else
      for (const route of routes)
        if (typeof route !== "string" || !route.startsWith("/"))
          problems.push(`prerender.routes entries must be strings starting with "/" (got ${show(route)})`)
  }
  const format = at("prerender.format")
  if (format !== undefined && !PRERENDER_FORMATS.includes(format as string))
    problems.push(`prerender.format must be ${list(PRERENDER_FORMATS)} (got ${show(format)})`)
  else if (format === "file" && at("app.trailingSlash") === "always")
    problems.push('prerender.format "file" cannot be used with app.trailingSlash "always"')
  const conflict = at("prerender.conflict")
  if (conflict !== undefined && !PRERENDER_CONFLICTS.includes(conflict as string))
    problems.push(`prerender.conflict must be one of ${oneOf(PRERENDER_CONFLICTS)} (got ${show(conflict)})`)
  for (const key of ["onMissingId", "onUnseenRoutes"]) {
    const report = at(`prerender.${key}`)
    if (report !== undefined && !PRERENDER_REPORTS.includes(report as string))
      problems.push(`prerender.${key} must be one of ${oneOf(PRERENDER_REPORTS)} (got ${show(report)})`)
  }
  const errorPages = at("prerender.errorPages")
  if (errorPages !== undefined && typeof errorPages !== "boolean") {
    if (!Array.isArray(errorPages))
      problems.push(`prerender.errorPages must be a boolean or an array of status codes (got ${show(errorPages)})`)
    else
      for (const status of errorPages)
        if (!Number.isInteger(status))
          problems.push(`prerender.errorPages entries must be integer status codes (got ${show(status)})`)
  }
  const cacheKey = at("prerender.cacheKey")
  if (cacheKey !== undefined && typeof cacheKey !== "function")
    problems.push(
      `prerender.cacheKey must be a function of { path, params } returning a string or undefined (got ${show(cacheKey)})`,
    )
  const ignore = at("prerender.ignore")
  if (ignore !== undefined) {
    if (!Array.isArray(ignore))
      problems.push(`prerender.ignore must be an array of strings, RegExps or functions (got ${show(ignore)})`)
    else
      for (const entry of ignore)
        if (typeof entry !== "string" && typeof entry !== "function" && !(entry instanceof RegExp))
          problems.push(`prerender.ignore entries must be strings, RegExps or functions (got ${show(entry)})`)
  }

  const securityHeaders = at("server.securityHeaders")
  if (isObject(securityHeaders)) {
    for (const [name, value] of Object.entries(securityHeaders)) {
      const label = `server.securityHeaders[${JSON.stringify(name)}]`
      if (name === "hsts") problems.push(...hstsProblems(value))
      else if (name === "permissionsPolicy") problems.push(...permissionsPolicyProblems(value))
      else if (name === "crossOriginOpenerPolicy" || name === "crossOriginEmbedderPolicy") {
        const values = name === "crossOriginOpenerPolicy" ? COOP_VALUES : COEP_VALUES
        if (value !== undefined && value !== false && !values.includes(value as string))
          problems.push(`server.securityHeaders.${name} must be false or one of ${oneOf(values)} (got ${show(value)})`)
      } else if (!HEADER_NAME.test(name)) problems.push(`${label} is not a header name`)
      else if (value !== false && typeof value !== "string")
        problems.push(`${label} must be a string or false (got ${show(value)})`)
      else if (typeof value === "string" && /[\r\n]/.test(value)) problems.push(`${label} cannot contain a line break`)
    }
  } else if (securityHeaders !== undefined && typeof securityHeaders !== "boolean") {
    problems.push(
      `server.securityHeaders must be a boolean or an object of header names (got ${show(securityHeaders)})`,
    )
  }

  const requestIP = at("server.requestIP")
  if (isObject(requestIP)) {
    for (const key of Object.keys(requestIP))
      if (key !== "xForwardedFor" && key !== "trustedHops")
        problems.push(`server.requestIP.${key} is not an option; use xForwardedFor or trustedHops`)
    checkBoolean("server.requestIP.xForwardedFor", requestIP.xForwardedFor, problems)
    const hops = requestIP.trustedHops
    if (hops !== undefined && !(typeof hops === "number" && Number.isInteger(hops) && hops >= 1 && hops <= 10))
      problems.push(`server.requestIP.trustedHops must be an integer from 1 to 10 (got ${show(hops)})`)
  } else if (requestIP !== undefined) {
    problems.push(`server.requestIP must be { xForwardedFor?: boolean, trustedHops?: number } (got ${show(requestIP)})`)
  }

  const originCheck = at("server.originCheck")
  if (isObject(originCheck)) {
    for (const key of Object.keys(originCheck))
      if (key !== "allow") problems.push(`server.originCheck.${key} is not an option; use allow`)
    const allow = originCheck.allow
    if (allow !== undefined && !Array.isArray(allow))
      problems.push(`server.originCheck.allow must be an array of origins (got ${show(allow)})`)
    else
      for (const entry of allow ?? [])
        if (!isOrigin(entry))
          problems.push(
            `server.originCheck.allow entry ${show(entry)} must be an origin such as ${JSON.stringify(originOf(entry))}`,
          )
  } else if (originCheck !== undefined && typeof originCheck !== "boolean") {
    problems.push(`server.originCheck must be a boolean or { allow?: string[] } (got ${show(originCheck)})`)
  }

  const etag = at("server.etag")
  if (etag !== undefined && typeof etag !== "boolean" && etag !== "weak" && etag !== "strong")
    problems.push(`server.etag must be a boolean, "weak" or "strong" (got ${show(etag)})`)

  const earlyHints = at("server.earlyHints")
  if (earlyHints !== undefined && typeof earlyHints !== "boolean")
    problems.push(`server.earlyHints must be a boolean (got ${show(earlyHints)})`)

  const https = at("server.https")
  if (https !== undefined) {
    if (!isObject(https)) problems.push(`server.https must be { key, cert, ca?, passphrase? } (got ${show(https)})`)
    else {
      for (const key of Object.keys(https))
        if (!["key", "cert", "ca", "passphrase"].includes(key))
          problems.push(`server.https.${key} is not an option; use key, cert, ca or passphrase`)
      for (const key of ["key", "cert"])
        if (typeof https[key] !== "string" || https[key] === "")
          problems.push(`server.https.${key} must be PEM text or a file path (got ${show(https[key])})`)
      for (const key of ["ca", "passphrase"])
        if (https[key] !== undefined && typeof https[key] !== "string")
          problems.push(`server.https.${key} must be a string (got ${show(https[key])})`)
    }
  }
  const unix = at("server.unix")
  if (unix !== undefined && (typeof unix !== "string" || unix === ""))
    problems.push(`server.unix must be a non-empty string path (got ${show(unix)})`)
  for (const key of ["http2", "http3"]) {
    const value = at(`server.${key}`)
    if (value !== undefined && typeof value !== "boolean")
      problems.push(`server.${key} must be a boolean (got ${show(value)})`)
  }
  if (at("server.http3") === true && typeof unix === "string" && unix !== "")
    problems.push(
      "server.http3 and server.unix cannot both be set: HTTP/3 listens on UDP and a Unix socket has no port",
    )

  const serverCompress = at("server.compress")
  if (isObject(serverCompress)) {
    for (const key of Object.keys(serverCompress))
      if (key !== "threshold" && key !== "encodings")
        problems.push(`server.compress.${key} is not an option; use threshold or encodings`)
    const threshold = serverCompress.threshold
    if (threshold !== undefined && (typeof threshold !== "number" || !Number.isInteger(threshold) || threshold < 0))
      problems.push(`server.compress.threshold must be a non-negative integer (got ${show(threshold)})`)
    const encodings = serverCompress.encodings
    if (encodings !== undefined && (!Array.isArray(encodings) || encodings.length === 0))
      problems.push(
        `server.compress.encodings must be a non-empty array of "zstd", "br", "gzip" or "deflate" (got ${show(encodings)})`,
      )
    else
      for (const entry of encodings ?? [])
        if (entry !== "zstd" && entry !== "br" && entry !== "gzip" && entry !== "deflate")
          problems.push(`server.compress.encodings entry ${show(entry)} is not a coding; use zstd, br, gzip or deflate`)
  } else if (serverCompress !== undefined && typeof serverCompress !== "boolean") {
    problems.push(`server.compress must be a boolean or { threshold?, encodings? } (got ${show(serverCompress)})`)
  }

  problems.push(...cspProblems(at("server.csp")))
  if (at("server.csp.report") === true) {
    for (const key of ["app.baseURL", "server.clientReports.path"]) {
      const value = at(key)
      const held = typeof value === "string" ? value.match(/[\s;,"\x00-\x1f\x7f]/)?.[0] : undefined
      if (held)
        problems.push(
          `${key} ${JSON.stringify(value)} holds ${JSON.stringify(held)}, which cannot go into the report-uri of server.csp.report`,
        )
    }
  }

  validateObservability(at, problems)

  const experimental = at("experimental")
  if (experimental !== undefined && !isObject(experimental))
    problems.push(`experimental must be an object (got ${show(experimental)})`)
  else {
    for (const key of EXPERIMENTAL_KEYS) checkBoolean(`experimental.${key}`, at(`experimental.${key}`), problems)
    islandsProblems(at("islands"), at("framework"), problems)
  }
  const future = at("future")
  if (future !== undefined && !isObject(future)) problems.push(`future must be an object (got ${show(future)})`)
  else if (future) for (const key of FUTURE_KEYS) checkBoolean(`future.${key}`, at(`future.${key}`), problems)

  const appId = at("appId")
  if (appId !== undefined && (typeof appId !== "string" || !APP_ID_PATTERN.test(appId)))
    problems.push(`appId must be lower-case letters, digits and "-", starting with a letter (got ${show(appId)})`)

  const react = at("react")
  if (react !== undefined && !isObject(react)) problems.push(`react must be an object (got ${show(react)})`)
  else if (react !== undefined) {
    for (const key of Object.keys(react))
      if (!["strictMode", "identifierPrefix"].includes(key)) problems.push(`react.${key} is not an option`)
    checkBoolean("react.strictMode", react.strictMode, problems)
    if (react.identifierPrefix !== undefined && typeof react.identifierPrefix !== "string")
      problems.push(`react.identifierPrefix must be a string (got ${show(react.identifierPrefix)})`)
  }

  const typescript = at("typescript")
  if (typescript !== undefined && !isObject(typescript))
    problems.push(`typescript must be an object (got ${show(typescript)})`)
  else if (typescript !== undefined) {
    for (const key of Object.keys(typescript))
      if (!["strict", "tsConfig", "typedPaths", "openapi"].includes(key))
        problems.push(`typescript.${key} is not an option`)
    checkBoolean("typescript.strict", typescript.strict, problems)
    checkBoolean("typescript.typedPaths", typescript.typedPaths, problems)
    if (typescript.tsConfig !== undefined && !isObject(typescript.tsConfig))
      problems.push(`typescript.tsConfig must be an object (got ${show(typescript.tsConfig)})`)
    openApiProblems(typescript.openapi, problems)
  }

  markdownProblems(at("markdown"), problems)
  serviceWorkerProblems(at("serviceWorker"), problems)
  skewProtectionProblems(at("skewProtection"), at("app.buildAssetsDir"), problems)
  revalidateProblems(at("server.revalidate"), problems)
  cdnPurgeProblems(at("server.cdnPurge"), problems)
  pubsubProblems(at("server.pubsub"), problems)
  syncedStateProblems(at("server.syncedState"), problems)

  const cache = at("server.cache")
  problems.push(...cacheConfigProblems(cache))
  const profiles =
    isObject(cache) && isObject(cache.profiles)
      ? Object.keys(cache.profiles).filter((name) => PROFILE_NAME.test(name))
      : []
  if (at("routeRules") !== undefined)
    problems.push(
      ...routeRuleProblems(
        at("routeRules"),
        at("server.maxRequestBodySize"),
        [...Object.keys(BUILTIN_CACHE_PROFILES), ...profiles],
        pagesFolderOf(at("srcDir"), at("dir.pages")),
      ),
    )
  problems.push(...ignoreProblems(at("ignore"), at("ignorePrefix")))
  const publicAssets = at("publicAssets")
  if (
    publicAssets !== undefined &&
    !(
      Array.isArray(publicAssets) &&
      publicAssets.every(
        (entry) =>
          isObject(entry) &&
          typeof entry.dir === "string" &&
          Object.keys(entry).every((key) => key === "dir" || key === "baseURL" || key === "maxAge"),
      )
    )
  )
    problems.push("publicAssets must be an array of { dir, baseURL?, maxAge? }")
  const redirects = at("redirects")
  if (redirects !== undefined && !(typeof redirects === "string" && /\.(?:json|csv)$/.test(redirects)))
    problems.push(`redirects must name a .json or .csv file (got ${show(redirects)})`)
  return problems
}

/** The token is read at start, so only its form is checked here. */
function revalidateProblems(revalidate: unknown, problems: string[]): void {
  if (revalidate === undefined || revalidate === false) return
  if (!isObject(revalidate))
    return void problems.push(`server.revalidate must be false or { token?, path? } (got ${show(revalidate)})`)
  for (const key of Object.keys(revalidate))
    if (key !== "token" && key !== "path") problems.push(`server.revalidate.${key} is not an option`)
  const { token } = revalidate
  if (token !== undefined && typeof token !== "string" && !isEnvRef(token) && !isRemovedSecret(token))
    problems.push(`server.revalidate.token must be a string or env("NAME") (got ${show(token)})`)
  checkPath("server.revalidate.path", revalidate.path, problems)
}

/** `url` falls back to `REDIS_URL` at start, so only a configured one is checked here. */
function pubsubProblems(pubsub: unknown, problems: string[]): void {
  if (pubsub === undefined || pubsub === false) return
  const shape = 'server.pubsub must be false or { driver: "redis", url?, channelPrefix? }'
  if (
    !isObject(pubsub) ||
    Object.keys(pubsub).some((key) => key !== "driver" && key !== "url" && key !== "channelPrefix")
  )
    return void problems.push(shape)
  if (pubsub.driver !== "redis") problems.push(`server.pubsub.driver must be "redis" (got ${show(pubsub.driver)})`)
  if (pubsub.url !== undefined && !isRedisUrl(pubsub.url))
    problems.push("server.pubsub.url must be a redis:// or rediss:// URL")
  if (pubsub.channelPrefix !== undefined && typeof pubsub.channelPrefix !== "string") problems.push(shape)
}

function syncedStateProblems(synced: unknown, problems: string[]): void {
  if (synced === undefined || typeof synced === "boolean") return
  if (!isObject(synced))
    return void problems.push(
      `server.syncedState must be true, false or { path?, maxKeys?, maxSubscriptions? } (got ${show(synced)})`,
    )
  for (const key of Object.keys(synced))
    if (key !== "path" && key !== "maxKeys" && key !== "maxSubscriptions")
      problems.push(`server.syncedState.${key} is not an option`)
  const { path } = synced
  if (path !== undefined && !(typeof path === "string" && path.startsWith("/")))
    problems.push(`server.syncedState.path must start with "/"`)
  for (const key of ["maxKeys", "maxSubscriptions"]) {
    const value = synced[key]
    if (value !== undefined && !(Number.isSafeInteger(value) && (value as number) > 0))
      problems.push(`server.syncedState.${key} must be a positive integer`)
  }
}

const CDN_PURGE_KEYS: Record<string, { required: string[]; optional: string[] }> = {
  cloudflare: { required: ["zoneId", "token"], optional: [] },
  netlify: { required: [], optional: ["siteId", "token"] },
  vercel: { required: ["projectId", "token"], optional: ["teamId"] },
}

/** The credentials are read when a purge is sent, so only their form is checked here. */
function cdnPurgeProblems(purge: unknown, problems: string[]): void {
  if (purge === undefined) return
  if (!isObject(purge)) return void problems.push(`server.cdnPurge must be an object (got ${show(purge)})`)
  for (const [host, credentials] of Object.entries(purge)) {
    const keys = Object.hasOwn(CDN_PURGE_KEYS, host) ? CDN_PURGE_KEYS[host]! : undefined
    if (!keys) {
      problems.push(`server.cdnPurge.${host} is not an option; use cloudflare, netlify or vercel`)
      continue
    }
    if (credentials === undefined) continue
    const at = `server.cdnPurge.${host}`
    if (!isObject(credentials)) {
      problems.push(
        `${at} must be { ${[...keys.required, ...keys.optional.map((key) => `${key}?`)].join(", ")} } (got ${typeof credentials === "string" ? "a string" : show(credentials)})`,
      )
      continue
    }
    for (const key of Object.keys(credentials))
      if (!keys.required.includes(key) && !keys.optional.includes(key)) problems.push(`${at}.${key} is not an option`)
    for (const key of [...keys.required, ...keys.optional]) {
      const value = credentials[key]
      if (value === undefined) {
        if (keys.required.includes(key)) problems.push(`${at}.${key} is required`)
      } else if (key === "token") {
        if (!isSecretOption(value)) problems.push(`${at}.token must be a string or env("NAME") (got ${show(value)})`)
      } else if (typeof value !== "string" || value === "")
        problems.push(`${at}.${key} must be a non-empty string (got ${show(value)})`)
    }
  }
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

/** The checks of `routeRules`, for the config and for `addRouteRules`. */
export function routeRuleProblems(
  rules: unknown,
  maxRequestBodySize: unknown,
  profiles: readonly string[] = Object.keys(BUILTIN_CACHE_PROFILES),
  pagesFolder = "app/pages",
): string[] {
  if (!isObject(rules)) return [`routeRules must be an object of patterns to rules (got ${show(rules)})`]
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
  if (!problems.length) {
    try {
      for (const key of cookieKeyConflicts(rules as RouteRuleTable, "varies"))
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
export function isrCookieProblems(rules: RouteRuleTable, preset: string): string[] {
  if (!CDN_ISR_PRESETS.includes(preset)) return []
  return cookieKeyConflicts(rules, "isr").map(
    (key) =>
      `routeRules[${JSON.stringify(key)}] sets isr with cache.allowCookies or varies naming cookie; the ${preset} preset keeps isr pages in its CDN, which keys on the path and cache.allowQuery and ignores Vary, so one visitor's page would be served to everyone; use swr or cache instead of isr, or drop allowCookies and the cookie in varies`,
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

/** Each `:name` a `redirect`, `rewrite` or `proxy` target uses that neither the key nor a capture of the entry defines. */
function targetParamProblems(key: string, rule: Record<string, unknown>, captures: string[]): string[] {
  const defined = new Set([...patternParams(splitRuleKey(key).pattern), ...captures])
  const problems: string[] = []
  for (const name of ["redirect", "rewrite", "proxy"]) {
    const value = rule[name]
    const to =
      typeof value === "string" ? value : isObject(value) && typeof value.to === "string" ? value.to : undefined
    if (to === undefined) continue
    if (
      name !== "rewrite" &&
      /^(?:[A-Za-z][A-Za-z\d+.-]*:|[\\/]{2})/.test(to) &&
      /[/=]:[A-Za-z_]/.test(to) &&
      !/^(?:[A-Za-z][A-Za-z\d+.-]*:)?\/\/[^/\\?#:@*]/.test(to)
    ) {
      problems.push(
        `routeRules[${JSON.stringify(key)}].${name} target ${JSON.stringify(to)} must be scheme://host with the host written out, as in https://example.com/x`,
      )
      continue
    }
    for (const param of new Set(targetParams(to))) {
      if (!defined.has(param))
        problems.push(`routeRules[${JSON.stringify(key)}].${name} uses :${param}, which the key does not define`)
    }
  }
  return problems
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
  const problems: string[] = targetParamProblems(pattern, rule, captures)
  const unknownProfile = (at: string, name: unknown) => {
    if (typeof name === "string" && !profiles.includes(name))
      problems.push(`routeRules[${JSON.stringify(pattern)}]${at}: unknown profile ${JSON.stringify(name)}`)
  }
  unknownProfile(".cache", rule.cache)
  unknownProfile(".swr", rule.swr)
  if (
    rule.isr !== undefined &&
    typeof rule.isr !== "boolean" &&
    !(typeof rule.isr === "number" && Number.isFinite(rule.isr) && rule.isr > 0)
  ) {
    problems.push(
      `routeRules[${JSON.stringify(pattern)}].isr must be a positive number of seconds, true or false (got ${show(rule.isr)})`,
    )
  } else if (rule.isr !== undefined && rule.isr !== false) {
    const { cache } = rule
    const lifetime =
      rule.swr !== undefined && rule.swr !== false
        ? "swr"
        : typeof cache === "string"
          ? "cache"
          : isObject(cache) && cache.maxAge !== undefined
            ? "cache.maxAge"
            : isObject(cache) && cache.profile !== undefined
              ? "cache.profile"
              : undefined
    if (lifetime)
      problems.push(`routeRules[${JSON.stringify(pattern)}] sets isr and ${lifetime}; isr already caches these paths`)
  }
  if (isObject(rule.cache) && rule.cache.profile !== undefined) {
    if (typeof rule.cache.profile !== "string")
      problems.push(
        `routeRules[${JSON.stringify(pattern)}].cache.profile must be a profile name (got ${show(rule.cache.profile)})`,
      )
    else unknownProfile(".cache.profile", rule.cache.profile)
  }
  const maxResolveTime = isObject(rule.cache) ? rule.cache.maxResolveTime : undefined
  if (maxResolveTime !== undefined && !(typeof maxResolveTime === "number" && maxResolveTime >= 0)) {
    problems.push(
      `routeRules[${JSON.stringify(pattern)}].cache.maxResolveTime must be a number of seconds, 0 or Infinity (got ${show(maxResolveTime)})`,
    )
  }
  const staleIfError = isObject(rule.cache) ? rule.cache.staleIfError : undefined
  if (
    staleIfError !== undefined &&
    !(typeof staleIfError === "number" && Number.isFinite(staleIfError) && staleIfError >= 0)
  ) {
    problems.push(
      `routeRules[${JSON.stringify(pattern)}].cache.staleIfError must be a non-negative number of seconds (got ${show(staleIfError)})`,
    )
  }
  const maxEntrySize = isObject(rule.cache) ? rule.cache.maxEntrySize : undefined
  if (
    maxEntrySize !== undefined &&
    !(typeof maxEntrySize === "number" && Number.isSafeInteger(maxEntrySize) && maxEntrySize > 0)
  ) {
    problems.push(
      `routeRules[${JSON.stringify(pattern)}].cache.maxEntrySize must be a positive integer of bytes (got ${show(maxEntrySize)})`,
    )
  }
  checkBoolean(
    `routeRules[${JSON.stringify(pattern)}].cache.streamFill`,
    isObject(rule.cache) ? rule.cache.streamFill : undefined,
    problems,
  )
  const statusHeader = isObject(rule.cache) ? rule.cache.statusHeader : undefined
  if (
    statusHeader !== undefined &&
    typeof statusHeader !== "boolean" &&
    !(typeof statusHeader === "string" && HEADER_NAME.test(statusHeader))
  ) {
    problems.push(
      `routeRules[${JSON.stringify(pattern)}].cache.statusHeader must be true, false or a header name (got ${show(statusHeader)})`,
    )
  }
  const at = `routeRules[${JSON.stringify(pattern)}].cache`
  const { allowQuery, allowCookies, varies } = isObject(rule.cache) ? rule.cache : ({} as Record<string, unknown>)
  const base = isObject(rule.cache) ? rule.cache.base : undefined
  if (base !== undefined && !isCacheBase(base))
    problems.push(`${at}.base must be a mount name or a non-empty array of distinct mount names (got ${show(base)})`)
  if (allowQuery !== undefined && !isQueryAllowList(allowQuery))
    problems.push(`${at}.allowQuery must be true or an array of query names`)
  if (allowCookies !== undefined && !isCookieAllowList(allowCookies))
    problems.push(`${at}.allowCookies must be an array of cookie names`)
  else if (cookieVaryConflict(allowCookies, varies))
    problems.push(`${at}: allowCookies and varies: ["cookie"] cannot be set together`)
  const tags = isObject(rule.cache) ? rule.cache.tags : undefined
  if (tags !== undefined && !Array.isArray(tags))
    problems.push(`routeRules[${JSON.stringify(pattern)}].cache.tags must be an array of tags (got ${show(tags)})`)
  else if (Array.isArray(tags)) {
    for (const tag of tags) {
      const problem = cacheTagProblem(tag, false)
      if (problem) problems.push(`routeRules[${JSON.stringify(pattern)}].cache.tags: ${problem}`)
    }
  }
  if (rule.basicAuth !== undefined && rule.basicAuth !== false)
    problems.push(...basicAuthProblems(pattern, rule.basicAuth))
  if (rule.rateLimit !== undefined && rule.rateLimit !== false)
    problems.push(...rateLimitRuleProblems(pattern, rule.rateLimit))
  if (rule.ipRestriction !== undefined && rule.ipRestriction !== false)
    problems.push(...ipRestrictionRuleProblems(pattern, rule.ipRestriction))
  problems.push(...requestLimitProblems(pattern, rule, maxRequestBodySize))
  if (rule.cors !== undefined) problems.push(...corsRuleProblems(pattern, rule.cors))
  if (rule.originCheck !== undefined) problems.push(...originCheckRuleProblems(pattern, rule.originCheck))
  problems.push(...appRuleProblems(pattern, rule, pagesFolder))
  if (rule.speculation !== undefined && rule.speculation !== false)
    problems.push(`routeRules[${JSON.stringify(pattern)}].speculation must be false (got ${show(rule.speculation)})`)
  checkBoolean(`routeRules[${JSON.stringify(pattern)}].stream`, rule.stream, problems)
  if (rule.prerender !== undefined && typeof rule.prerender !== "boolean" && rule.prerender !== "shell")
    problems.push(
      `routeRules[${JSON.stringify(pattern)}].prerender must be true, false or "shell" (got ${show(rule.prerender)})`,
    )
  checkBoolean(`routeRules[${JSON.stringify(pattern)}].ensureStatic`, rule.ensureStatic, problems)
  if (rule.function !== undefined) problems.push(...functionRuleProblems(pattern, rule.function))
  if (rule.scripts !== undefined && rule.scripts !== false)
    problems.push(`routeRules[${JSON.stringify(pattern)}].scripts must be false (got ${show(rule.scripts)})`)
  if (rule.ssr !== undefined && typeof rule.ssr !== "boolean" && rule.ssr !== "data-only")
    problems.push(
      `routeRules[${JSON.stringify(pattern)}].ssr must be true, false or "data-only" (got ${show(rule.ssr)})`,
    )
  if (rule.rewrite !== undefined && typeof rule.rewrite !== "string")
    problems.push(
      `routeRules[${JSON.stringify(pattern)}].rewrite must be an app path string (got ${show(rule.rewrite)})`,
    )
  if (rule.redirect === undefined) return problems
  const { redirect } = rule
  if (isObject(redirect) && Object.hasOwn(redirect, "permanent")) {
    problems.push(`routeRules[${JSON.stringify(pattern)}].redirect has no key "permanent"; write status: 308`)
    return problems
  }
  const valid =
    typeof redirect === "string" ||
    (isObject(redirect) &&
      typeof redirect.to === "string" &&
      (redirect.status === undefined || REDIRECT_STATUS.includes(redirect.status as number)))
  if (!valid)
    problems.push(
      `routeRules[${JSON.stringify(pattern)}].redirect must be a string or { to: string, status?: ${REDIRECT_STATUS.join(" | ")} } (got ${show(redirect)})`,
    )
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

function appRuleProblems(pattern: string, rule: Record<string, unknown>, pagesFolder: string): string[] {
  const at = `routeRules[${JSON.stringify(pattern)}]`
  const problems: string[] = []
  const { appLayout } = rule
  if (appLayout !== undefined && appLayout !== false && !isName(appLayout))
    problems.push(`${at}.appLayout must be a layout name or false (got ${show(appLayout)})`)
  if ("appMiddleware" in rule)
    problems.push(`${at}.appMiddleware was removed; put the middleware in ${folderConfigOf(pattern, pagesFolder)}`)
  return problems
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

function originCheckRuleProblems(pattern: string, originCheck: unknown): string[] {
  const at = `routeRules[${JSON.stringify(pattern)}].originCheck`
  if (
    !isObject(originCheck) ||
    !Array.isArray(originCheck.allow) ||
    Object.keys(originCheck).some((key) => key !== "allow")
  )
    return [`${at} must be { allow: string[] } (got ${show(originCheck)})`]
  return originCheck.allow
    .filter((entry) => !isOrigin(entry))
    .map((entry) => `${at}.allow entry ${show(entry)} must be an origin such as ${JSON.stringify(originOf(entry))}`)
}

function basicAuthProblems(pattern: string, basicAuth: unknown): string[] {
  const at = `routeRules[${JSON.stringify(pattern)}].basicAuth`
  const shape = `${at} must be false or { username: string, password: string | env("NAME"), realm?: string } (got ${show(basicAuth)})`
  if (!isObject(basicAuth)) return [shape]
  const { username, password, realm } = basicAuth
  const valid = typeof username === "string" && username !== "" && isSecretOption(password)
  const keys = Object.keys(basicAuth).every((key) => ["username", "password", "realm"].includes(key))
  if (!valid || !keys) return [shape]
  const problem = realm === undefined ? undefined : realmProblem(realm)
  return [
    ...(problem ? [`${at}.realm ${problem}`] : []),
    ...(username.includes(":") ? [`${at}.username must not contain ":"`] : []),
  ]
}

function rateLimitRuleProblems(pattern: string, rateLimit: unknown): string[] {
  const at = `routeRules[${JSON.stringify(pattern)}].rateLimit`
  if (!isObject(rateLimit) || !Object.keys(rateLimit).every((key) => ["limit", "window", "key"].includes(key))) {
    return [
      `${at} must be false or { limit: number, window: number, key?: "ip" | "fingerprint" } (got ${show(rateLimit)})`,
    ]
  }
  return [
    ...rateLimitProblems(rateLimit).map(
      ([field, problem]) => `${at}.${field} ${problem} (got ${show(rateLimit[field])})`,
    ),
    ...(rateLimit.key === undefined || rateLimit.key === "ip" || rateLimit.key === "fingerprint"
      ? []
      : [`${at}.key must be "ip" or "fingerprint" (got ${show(rateLimit.key)})`]),
  ]
}

/** The step's checks at load, each message under the rule's path. */
function ipRestrictionRuleProblems(pattern: string, ipRestriction: unknown): string[] {
  const at = `routeRules[${JSON.stringify(pattern)}]`
  if (!isObject(ipRestriction) || !Object.keys(ipRestriction).every((key) => key === "allow" || key === "deny")) {
    return [`${at}.ipRestriction must be false or { allow?: string[], deny?: string[] } (got ${show(ipRestriction)})`]
  }
  try {
    ipRestrictionPlan(ipRestriction as IPRestrictionOptions)
    return []
  } catch (error) {
    return [`${at}.${(error as Error).message}`]
  }
}

/** A rule's `cors` passes the same checks as `handleCors`, at load instead of on each request. */
function corsRuleProblems(pattern: string, cors: unknown): string[] {
  const at = `routeRules[${JSON.stringify(pattern)}].cors`
  if (typeof cors === "boolean") return []
  if (!isObject(cors)) return [`${at} must be a boolean or CORS options (got ${show(cors)})`]
  if (typeof cors.origin === "function")
    return [`${at}.origin cannot be a function in a route rule; list origins or RegExps`]
  try {
    corsPlan(cors as CorsOptions)
    return []
  } catch (error) {
    return [`${at}: ${(error as Error).message.replace(/^handleCors: /, "")}`]
  }
}

const FUNCTION_KEYS = ["maxDuration", "memory", "regions", "runtime"]

/** The `function` rule is an object of `maxDuration`, `memory` and `regions`, at least one. */
function functionRuleProblems(pattern: string, value: unknown): string[] {
  const at = `routeRules[${JSON.stringify(pattern)}].function`
  if (!isObject(value) || Array.isArray(value) || Object.keys(value).length === 0)
    return [
      `${at} must be { maxDuration?: number | "max", memory?: number, regions?: string[], runtime?: "edge" } with at least one key (got ${show(value)})`,
    ]
  const problems = Object.keys(value)
    .filter((key) => !FUNCTION_KEYS.includes(key))
    .map((key) => `${at} has no key ${JSON.stringify(key)}; use maxDuration, memory, regions or runtime`)
  const { maxDuration, memory, regions, runtime } = value
  if (runtime !== undefined && runtime !== "edge") problems.push(`${at}.runtime must be "edge" (got ${show(runtime)})`)
  else if (runtime === "edge" && (maxDuration !== undefined || memory !== undefined))
    problems.push(`${at} with runtime "edge" takes regions only; the Edge runtime has no maxDuration or memory setting`)
  if (maxDuration !== undefined && maxDuration !== "max" && !(isInteger(maxDuration) && maxDuration >= 1))
    problems.push(`${at}.maxDuration must be a positive integer of seconds or "max" (got ${show(maxDuration)})`)
  if (memory !== undefined && !(isInteger(memory) && memory >= 1))
    problems.push(`${at}.memory must be a positive integer of megabytes (got ${show(memory)})`)
  if (
    regions !== undefined &&
    !(
      Array.isArray(regions) &&
      regions.length > 0 &&
      regions.every((region) => typeof region === "string" && region !== "")
    )
  )
    problems.push(`${at}.regions must be a non-empty array of region names (got ${show(regions)})`)
  return problems
}

/** `bodyLimit` bytes up to the platform's cap, `timeout` seconds. */
function requestLimitProblems(pattern: string, rule: Record<string, unknown>, cap: unknown): string[] {
  const problems: string[] = []
  const { bodyLimit, timeout } = rule
  if (bodyLimit !== undefined && !(isInteger(bodyLimit) && bodyLimit >= 1)) {
    problems.push(
      `routeRules[${JSON.stringify(pattern)}].bodyLimit must be an integer of bytes from 1 to server.maxRequestBodySize (got ${show(bodyLimit)})`,
    )
  } else if (isInteger(bodyLimit) && isInteger(cap) && bodyLimit > cap) {
    problems.push(
      `Route rule ${JSON.stringify(pattern)} bodyLimit ${bodyLimit} is above server.maxRequestBodySize ${cap}; the platform refuses the body first`,
    )
  }
  if (timeout !== undefined && !isTimeout(timeout))
    problems.push(
      `routeRules[${JSON.stringify(pattern)}].timeout must be a number of seconds above 0 and at most 86400 (got ${show(timeout)})`,
    )
  return problems
}

/** `/docs`, `docs` and `docs/` all become `/docs/`; the empty string becomes `/`. */
export function normalizePath(value: string): string {
  const trimmed = value.replace(/^\/+|\/+$/g, "")
  return trimmed ? `/${trimmed}/` : "/"
}

/** One warning per key of the user's config that is neither a Hamur key nor a loaded module's `configKey`. */
export function unknownKeyWarnings(userKeys: Iterable<string>, moduleKeys: Iterable<string>): string[] {
  const known = new Set<string>([
    ...CONFIG_KEYS,
    ...moduleKeys,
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
    warnings.push(diagnostic("HAMUR_W0196", `Unknown config key "${key}"${hint ? ` (did you mean "${hint}"?)` : ""}`))
  }
  return warnings
}

const HSTS_KEYS = ["maxAge", "includeSubDomains", "preload"]
const HSTS_PRELOAD_MIN_AGE = 31536000
const PERMISSIONS_FEATURE = /^[a-z][a-z0-9-]*$/
const COOP_VALUES = ["same-origin", "same-origin-allow-popups", "noopener-allow-popups", "unsafe-none"]
const COEP_VALUES = ["require-corp", "credentialless", "unsafe-none"]

/** `server.securityHeaders.hsts`. */
function hstsProblems(hsts: unknown): string[] {
  if (hsts === undefined || typeof hsts === "boolean") return []
  if (!isObject(hsts))
    return [
      `server.securityHeaders.hsts must be a boolean or { maxAge?, includeSubDomains?, preload? } (got ${show(hsts)})`,
    ]
  const problems: string[] = []
  for (const key of Object.keys(hsts))
    if (!HSTS_KEYS.includes(key))
      problems.push(`server.securityHeaders.hsts.${key} is not an option; use ${HSTS_KEYS.join(", ")}`)
  const { maxAge, includeSubDomains, preload } = hsts
  if (maxAge !== undefined && !(isInteger(maxAge) && maxAge >= 0))
    problems.push(`server.securityHeaders.hsts.maxAge must be an integer of seconds, 0 or more (got ${show(maxAge)})`)
  checkBoolean("server.securityHeaders.hsts.includeSubDomains", includeSubDomains, problems)
  checkBoolean("server.securityHeaders.hsts.preload", preload, problems)
  if (preload === true && (includeSubDomains !== true || (isInteger(maxAge) && maxAge < HSTS_PRELOAD_MIN_AGE))) {
    problems.push(
      `server.securityHeaders.hsts.preload needs maxAge of at least ${HSTS_PRELOAD_MIN_AGE} and includeSubDomains: true`,
    )
  }
  return problems
}

/** `server.securityHeaders.permissionsPolicy`. */
function permissionsPolicyProblems(policy: unknown): string[] {
  if (policy === undefined) return []
  if (!isObject(policy))
    return [
      `server.securityHeaders.permissionsPolicy must be an object of feature names such as { camera: [] } (got ${show(policy)})`,
    ]
  const problems: string[] = []
  for (const [feature, allow] of Object.entries(policy)) {
    const label = `server.securityHeaders.permissionsPolicy[${JSON.stringify(feature)}]`
    if (!PERMISSIONS_FEATURE.test(feature))
      problems.push(`${label} is not a feature name: use lower-case letters, digits and "-"`)
    else if (!Array.isArray(allow))
      problems.push(`${label} must be an array of "self", "*" or origins (got ${show(allow)})`)
    else
      for (const entry of allow)
        if (entry !== "self" && entry !== "*" && !isOrigin(entry))
          problems.push(
            `${label} entry ${show(entry)} must be "self", "*" or an origin such as ${JSON.stringify(originOf(entry))}`,
          )
  }
  return problems
}

const CSP_KEYS = ["mode", "directives", "strictDynamic", "reportOnly", "report", "trustedTypes"]
const REPORT_DIRECTIVES = ["report-uri", "report-to"]
/** Trusted Types `tt-policy-name`. */
const TRUSTED_TYPES_DIRECTIVES = ["trusted-types", "require-trusted-types-for"]
const TRUSTED_TYPES_POLICY = /^[A-Za-z0-9\-#=_/@.%]+$/
const CSP_MODES = ["auto", "nonce", "hash"]
const CSP_DIRECTIVE_NAME = /^[a-z][a-z-]*$/
/** CSP3 and the directives it keeps from CSP2; another name warns once at load. */
const CSP_DIRECTIVES = new Set([
  "base-uri",
  "child-src",
  "connect-src",
  "default-src",
  "fenced-frame-src",
  "font-src",
  "form-action",
  "frame-ancestors",
  "frame-src",
  "img-src",
  "manifest-src",
  "media-src",
  "object-src",
  "report-to",
  "report-uri",
  "require-trusted-types-for",
  "sandbox",
  "script-src",
  "script-src-attr",
  "script-src-elem",
  "style-src",
  "style-src-attr",
  "style-src-elem",
  "trusted-types",
  "upgrade-insecure-requests",
  "webrtc",
  "worker-src",
])

/** `server.csp` is `false` or an object of its keys; a directive name is lower case, an entry holds no `;`, `,` or control character. */
function cspProblems(csp: unknown): string[] {
  if (csp === undefined || csp === false) return []
  if (!isObject(csp)) return [`server.csp must be false or an object such as { mode: "auto" } (got ${show(csp)})`]
  const problems: string[] = []
  for (const key of Object.keys(csp))
    if (!CSP_KEYS.includes(key)) problems.push(`server.csp.${key} is not an option; use ${CSP_KEYS.join(", ")}`)
  if (csp.mode !== undefined && !CSP_MODES.includes(csp.mode as string))
    problems.push(`server.csp.mode must be one of ${oneOf(CSP_MODES)} (got ${show(csp.mode)})`)
  checkBoolean("server.csp.strictDynamic", csp.strictDynamic, problems)
  checkBoolean("server.csp.reportOnly", csp.reportOnly, problems)
  checkBoolean("server.csp.report", csp.report, problems)
  problems.push(...trustedTypesProblems(csp.trustedTypes))
  const { directives } = csp
  if (directives === undefined) return problems
  if (!isObject(directives))
    return [...problems, `server.csp.directives must be an object of directive names (got ${show(directives)})`]
  for (const [name, list] of Object.entries(directives)) {
    const label = `server.csp.directives[${JSON.stringify(name)}]`
    if (!CSP_DIRECTIVE_NAME.test(name))
      problems.push(`${label} is not a directive name: use lower-case letters and "-"`)
    if (TRUSTED_TYPES_DIRECTIVES.includes(name) && csp.trustedTypes) {
      problems.push(
        `${label} cannot be set with server.csp.trustedTypes: Hamur writes it; list the app's own policies in server.csp.trustedTypes: { policies: [...] }`,
      )
      continue
    }
    if (REPORT_DIRECTIVES.includes(name) && csp.report) {
      problems.push(`${label} cannot be set with server.csp.report: Hamur writes it, toward its reports endpoint`)
      continue
    }
    if (name === "require-trusted-types-for" && list !== false) {
      problems.push(
        `${label} needs server.csp.trustedTypes: without it Hamur's client writes plain strings to the sinks it guards and the page does not render; set server.csp.trustedTypes: true`,
      )
      continue
    }
    if (name === "script-src" && (list === false || (Array.isArray(list) && !list.length))) {
      problems.push(
        `${label} cannot be ${list === false ? "false" : "empty"}: the nonce or the hashes of the document's own scripts go into it; list at least "'self'"`,
      )
      continue
    }
    if (list === false) continue
    if (!Array.isArray(list)) {
      problems.push(`${label} must be an array of sources or false (got ${show(list)})`)
      continue
    }
    for (const entry of list) {
      if (typeof entry !== "string") problems.push(`${label} entry ${show(entry)} must be a string`)
      else {
        const held = entry.match(/[;,]/)?.[0]
        if (held) problems.push(`${label} entry ${JSON.stringify(entry)} holds ${JSON.stringify(held)}`)
        else if (/[\x00-\x1f\x7f]/.test(entry))
          problems.push(`${label} entry ${JSON.stringify(entry)} holds a control character`)
        else if ((name === "script-src" || name === "script-src-elem") && entry.toLowerCase() === "'none'") {
          problems.push(
            `${label} cannot hold "'none'": the nonce or the hashes of the document's own scripts go into it, and any other source turns 'none' off; list at least "'self'"`,
          )
        }
      }
    }
  }
  return problems
}

/** `server.csp.trustedTypes` is a boolean or `{ policies }` of Trusted Types policy names. */
function trustedTypesProblems(value: unknown): string[] {
  if (value === undefined || typeof value === "boolean") return []
  if (!isObject(value))
    return [`server.csp.trustedTypes must be a boolean or { policies: string[] } (got ${show(value)})`]
  const problems: string[] = []
  for (const key of Object.keys(value))
    if (key !== "policies") problems.push(`server.csp.trustedTypes.${key} is not an option; use policies`)
  const { policies } = value
  if (!Array.isArray(policies))
    return [...problems, `server.csp.trustedTypes.policies must be an array of policy names (got ${show(policies)})`]
  for (const name of policies) {
    if (typeof name !== "string" || !TRUSTED_TYPES_POLICY.test(name))
      problems.push(
        `server.csp.trustedTypes.policies entry ${show(name)} is not a Trusted Types policy name: use letters, digits and - # = _ / @ . %`,
      )
  }
  return problems
}

/**
 * Moves each graduated key of `config.experimental` to its new key, unless `given` (the config before the defaults) sets the new
 * key, and drops each removed key; returns one warning per key found. Run before `validateConfig`, so a moved value is checked as
 * the new key.
 */
export function moveExperimentalKeys(
  config: HamurConfig,
  given: HamurConfig,
  moved: Record<string, string> = EXPERIMENTAL_MOVED,
  removed: Record<string, string> = EXPERIMENTAL_REMOVED,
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
    warnings.push(diagnostic("HAMUR_W0252", `experimental.${key} is now ${to}; rename it in hamur.config.ts`))
  }
  for (const [key, replacement] of Object.entries(removed)) {
    if (rest[key] === undefined) continue
    delete rest[key]
    warnings.push(diagnostic("HAMUR_W0253", `experimental.${key} was removed in ${replacement}`))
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
          `Unknown ${name} key "${key}"${listKnown ? `; known keys: ${known.length ? known.join(", ") : "none"}` : hint ? ` (did you mean "${hint}"?)` : ""}`,
        ),
      )
    }
  }
  const directives = at("server.csp.directives")
  if (isObject(directives)) {
    for (const name of Object.keys(directives))
      if (CSP_DIRECTIVE_NAME.test(name) && !CSP_DIRECTIVES.has(name))
        warnings.push(
          diagnostic(
            "HAMUR_W0192",
            `server.csp.directives[${JSON.stringify(name)}] is not a CSP directive; it is sent as written`,
          ),
        )
  }
  warnings.push(...routeRuleWarnings(at("routeRules")))
  return warnings
}

/** A rule that sets `stream: true` beside a key that buffers its paths anyway. */
export function streamRuleWarning(pattern: string, rule: Record<string, unknown>): string | undefined {
  if (rule.stream !== true) return undefined
  const at = `routeRules[${JSON.stringify(pattern)}].stream: true has no effect`
  if (rule.prerender === true) return `${at}: the path is prerendered, and a prerendered page is written whole`
  if (!cachesAnswers(rule)) return undefined
  return `${at}: the path is cached by ${rule.isr !== undefined && rule.isr !== false ? "isr" : rule.swr !== undefined && rule.swr !== false ? "swr" : "cache"}, and a cached answer is buffered`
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
      if (!isObject(rule.cors) || corsRuleProblems(pattern, rule.cors).length) continue
      for (const loose of corsPlan(rule.cors as CorsOptions).loose)
        warnings.push(
          diagnostic("HAMUR_W2005", `routeRules[${JSON.stringify(pattern)}].cors: ${looseOriginWarning(loose)}`),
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
    warnings.push(diagnostic("HAMUR_W0195", `Unknown hook "${name}"${hint ? ` (did you mean "${hint}"?)` : ""}`))
  }
  return warnings
}
