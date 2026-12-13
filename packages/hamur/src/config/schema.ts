import type { BunPlugin } from "bun"
import type { LinkDefaults } from "../app/link.ts"
import type { IslandLibraryName } from "../app/island.ts"
import type { PageTransition } from "../app/transition.ts"
import { isViewTransitionType, type ViewTransitionOption } from "../app/view-transition-option.ts"
import type { LogLevel } from "../log/logger.ts"
import type { MarkdownOptions } from "../markdown/options.ts"
import type { CacheProfile } from "../server/cache-profile.ts"
import type { CacheDefaults } from "../server/cache.ts"
import { cacheTagProblem } from "../server/cache-tag.ts"
import { cookieVaryConflict, isCacheBase, isCookieAllowList, isQueryAllowList } from "../server/cache-key.ts"
import { corsPlan, type CorsOptions } from "../server/cors.ts"
import { realmProblem } from "../server/crypto/basic-auth.ts"
import { isTimeout } from "../server/deadline.ts"
import { ipRestrictionPlan, type IPRestrictionOptions } from "../server/ip-restriction.ts"
import type { OpenAPIConfig } from "../server/openapi.ts"
import { rateLimitProblems } from "../server/rate-limit.ts"
import type { Secret } from "../server/storage/secrets.ts"
import type { TaskName } from "../server/task.ts"
import { APP_ID_PATTERN } from "../shared/app-id.ts"
import { HTML_LIMITED_BOTS } from "../shared/bots.ts"
import { BUN_LOADER_EXTENSIONS } from "../shared/bun-loaders.ts"
import { isEnvRef, type EnvRef } from "../shared/env-ref.ts"
import { isHydrationMismatchMode, type HydrationMismatchMode } from "../shared/hydration.ts"
import type { WebAppManifest } from "../shared/manifest.ts"
import { cdnURLError, cdnURLOf, originError } from "../shared/public-url.ts"
import {
  patternParams,
  routeRulePatternProblem,
  splitRuleKey,
  targetParams,
  type RouteRuleCache,
} from "../shared/route-rules.ts"
import { siteOrigin, tenantHost, type SiteBase, type SiteInput } from "../shared/site.ts"
import { TRAILING_SLASH } from "../shared/url.ts"
import {
  allowedHostsProblems,
  checkBoolean,
  checkPath,
  HEADER_NAME,
  isHttpUrl,
  isInteger,
  isObject,
  isOrigin,
  isRemovedSecret,
  isSecretOption,
  list,
  originOf,
  quoted,
  show,
  showJson,
  switchObject,
  valueAt,
} from "./checks.ts"
import type { GraphQLConfig, ResolvedGraphQLConfig } from "./graphql.ts"
import type {
  CdnPurgeConfig,
  ClientReportsConfig,
  CompressCoding,
  CompressOptions,
  ConfigHead,
  CssModulesConfig,
  CssModulesOptions,
  DbTaskQueue,
  DevServerHandler,
  DevServerHttps,
  ImportProtectionConfig,
  LogOtlpConfig,
  MetricsConfig,
  NetlifyFunctionsConfig,
  NetlifyPlatformConfig,
  OpenApiSource,
  OtlpConfig,
  PlatformTaskQueue,
  PubsubConfig,
  RequestLogConfig,
  ResolvedCsp,
  SourcemapSides,
  SpeculationRules,
  StorageMount,
  TracingConfig,
  VercelFunctionsConfig,
  VercelPlatformConfig,
  VercelRuntime,
} from "./types.ts"

/** Called for a value that is not `undefined`; `path` is the key's full path, `config` the whole config being checked. */
type Check = (value: unknown, path: string, problems: string[], config: Readonly<Record<string, unknown>>) => void

/** One config key: its default and its check; `In` is what the config file takes, `Out` what the resolved config holds. */
export interface ConfigKey<In, Out = In, Optional extends boolean = boolean> {
  readonly default?: In
  /** The default under `hamur dev`, where it differs. */
  readonly devDefault?: In
  /** The resolved config may lack the key: it has no default and the loader sets none. */
  readonly optional?: Optional
  readonly check?: Check
  /** Types only, never set. */
  readonly types?: { input: In; resolved: Out }
}

type Section = Readonly<Record<string, ConfigKey<unknown>>>

type InputOf<K> = K extends ConfigKey<infer In, unknown> ? In : never
type ResolvedOf<K> = K extends ConfigKey<unknown, infer Out> ? Out : never

/** A section as the config file writes it: every key optional. */
export type ConfigInput<S> = { -readonly [K in keyof S]?: InputOf<S[K]> }

/** A section as the resolved config holds it: every key set but the `optional` ones. */
export type ConfigResolved<S> = {
  -readonly [K in keyof S as S[K] extends ConfigKey<unknown, unknown, true> ? never : K]: ResolvedOf<S[K]>
} & {
  -readonly [K in keyof S as S[K] extends ConfigKey<unknown, unknown, true> ? K : never]?: ResolvedOf<S[K]>
}

interface KeySpec<In> {
  readonly default?: In
  readonly devDefault?: In
  readonly check?: Check
}

function key<In, Out = In>(spec: KeySpec<In> & { readonly optional: true }): ConfigKey<In, Out, true>
function key<In, Out = In>(spec: KeySpec<In>): ConfigKey<In, Out, false>
function key(spec: KeySpec<unknown> & { readonly optional?: true }): ConfigKey<unknown, unknown> {
  return spec
}

function oneOf<const V extends readonly string[]>(
  values: V,
  fallback: V[number],
): ConfigKey<V[number], V[number], false> {
  return key<V[number]>({
    default: fallback,
    check(value, path, problems) {
      if (!(values as readonly string[]).includes(value as string))
        problems.push(`${path} must be ${list(values)} (got ${show(value)})`)
    },
  })
}

function flag(fallback: boolean): ConfigKey<boolean, boolean, false> {
  return key<boolean>({ default: fallback, check: (value, path, problems) => checkBoolean(path, value, problems) })
}

function clone<T>(value: T): T {
  if (Array.isArray(value)) return value.map(clone) as T
  if (isObject(value) && Object.getPrototypeOf(value) === Object.prototype)
    return Object.fromEntries(Object.entries(value).map(([name, entry]) => [name, clone(entry)])) as T
  return value
}

/** The defaults of a section, a fresh copy for each call; `dev` takes each key's `devDefault` where it has one. */
export function sectionDefaults<S extends Section>(section: S, dev = false): ConfigInput<S> {
  const defaults: Record<string, unknown> = {}
  for (const [name, entry] of Object.entries(section)) {
    const value = dev && entry.devDefault !== undefined ? entry.devDefault : entry.default
    if (value !== undefined) defaults[name] = clone(value)
  }
  return defaults as ConfigInput<S>
}

/** The problems of the keys of `section` set in `value`, in the order the section declares them. */
export function sectionProblems(
  path: string,
  section: Section,
  value: unknown,
  config: Readonly<Record<string, unknown>>,
  problems: string[],
): void {
  if (!isObject(value)) return
  for (const [name, entry] of Object.entries(section))
    if (value[name] !== undefined) entry.check?.(value[name], `${path}.${name}`, problems, config)
}

/** As `sectionProblems`, after the problems of a value that is not an object and of each key `section` does not declare. */
export function closedSectionProblems(
  path: string,
  section: Section,
  value: unknown,
  config: Readonly<Record<string, unknown>>,
  problems: string[],
): void {
  if (value === undefined) return
  if (!isObject(value)) return void problems.push(`${path} must be an object (got ${show(value)})`)
  for (const name of Object.keys(value))
    if (!Object.hasOwn(section, name)) problems.push(`${path}.${name} is not an option`)
  sectionProblems(path, section, value, config, problems)
}

const LINK_PROTOCOL = /^[a-z][a-z\d+.-]*$/
const TAG_NAME = /^[a-z][a-z\d-]*$/
const NOT_AN_APP_ROOT = /* @__PURE__ */ new Set([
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
const ANNOUNCER_POLITENESS = ["polite", "assertive", "off"]
const NAVIGATION_FOCUS = ["heading", "root", "none"]
const EAGERNESS = ["conservative", "moderate", "eager", "immediate"]
const NAVIGATION_SCROLL_KEY = ["entry", "path"]
const CROSS_ORIGIN = ["anonymous", "use-credentials"]
const PREFETCH_TRIGGERS = ["interaction", "visibility", "tap", "render"]

function attributesProblems(path: string, value: unknown, idOwner: string, problems: string[]): void {
  if (!isObject(value)) return void problems.push(`${path} must be an object of strings (got ${show(value)})`)
  for (const [name, entry] of Object.entries(value)) {
    if (name === "id") problems.push(`${path}.id is set by ${idOwner}`)
    else if (!ATTRIBUTE_NAME.test(name)) problems.push(`${path} key ${show(name)} must be an attribute name`)
    else if (typeof entry !== "string") problems.push(`${path}.${name} must be a string (got ${show(entry)})`)
  }
}

function msProblems(path: string, value: unknown, problems: string[]): void {
  if (value !== undefined && !(typeof value === "number" && Number.isFinite(value) && value >= 0))
    problems.push(`${path} must be a finite number of milliseconds, 0 or more (got ${show(value)})`)
}

function transitionProblems(value: unknown, path: string, problems: string[]): void {
  if (value === false) return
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

/** The `app` section. */
export const APP_CONFIG = {
  baseURL: /* @__PURE__ */ key<string>({
    default: "/",
    check(value, path, problems) {
      if (typeof value !== "string" || /^[a-z][a-z\d+.-]*:|^\/\/|[?#]/i.test(value))
        problems.push(`${path} must be a path such as "/docs/" (got ${show(value)})`)
    },
  }),
  buildAssetsDir: /* @__PURE__ */ key<string>({
    default: "/_hamur/",
    check(value, path, problems) {
      if (typeof value !== "string") problems.push(`${path} must be a path such as "/_hamur/" (got ${show(value)})`)
    },
  }),
  /** The origin and path every URL under `buildAssetsDir` starts with in a build; `HAMUR_APP_CDN_URL` replaces it at server start. The resolved config holds it ending in `/`, `""` without a CDN. */
  cdnURL: /* @__PURE__ */ key<string>({
    default: "",
    check(value, path, problems) {
      if (value !== "" && cdnURLOf(value) === undefined) problems.push(cdnURLError(path, value))
    },
  }),
  /** The public origin, scheme, host and optional port; `HAMUR_ORIGIN` replaces it at server start. The resolved config holds it as written; the server normalises it at start. */
  origin: /* @__PURE__ */ key<string>({
    optional: true,
    check(value, path, problems) {
      if (siteOrigin(value) === undefined) problems.push(originError(path, value))
    },
  }),
  head: /* @__PURE__ */ key<ConfigHead>({
    default: {
      meta: [{ charset: "utf-8" }, { name: "viewport", content: "width=device-width, initial-scale=1" }],
    },
  }),
  /** The id of the app root element; default `__<appId>`. */
  rootId: /* @__PURE__ */ key<string>({ default: "__hamur" }),
  /** The tag of the app root element. */
  rootTag: /* @__PURE__ */ key<string>({
    default: "div",
    check(value, path, problems) {
      if (!(typeof value === "string" && TAG_NAME.test(value)))
        problems.push(`${path} must be an HTML tag name (got ${show(value)})`)
      else if (NOT_AN_APP_ROOT.has(value)) problems.push(`${path} ${show(value)} cannot hold an app`)
    },
  }),
  /** More attributes of the root element, written after `id` and escaped. */
  rootAttrs: /* @__PURE__ */ key<Record<string, string>>({
    default: {},
    check: (value, path, problems) => attributesProblems(path, value, "app.rootId", problems),
  }),
  /** A file path from `rootDir` for the SPA loading template, or `false` to ignore `app/spa-loading-template.html`. */
  spaLoadingTemplate: /* @__PURE__ */ key<string | false>({
    optional: true,
    check(value, path, problems) {
      if (value !== false && !(typeof value === "string" && value.length > 0))
        problems.push(`${path} must be a file path or false (got ${show(value)})`)
    },
  }),
  /** The element that wraps the template and where it goes. In the resolved config `html` is the whole loader element, `""` without a template. */
  spaLoader: /* @__PURE__ */ key<
    { tag?: string; attrs?: Record<string, string>; location?: "body" | "within" },
    { tag: string; attrs: Record<string, string>; location: "body" | "within"; html: string }
  >({
    default: { tag: "div", attrs: {}, location: "body" },
    check(value, path, problems) {
      if (!isObject(value)) return void problems.push(`${path} must be an object (got ${show(value)})`)
      const { location, tag, attrs } = value
      if (location !== undefined && location !== "body" && location !== "within")
        problems.push(`${path}.location must be "body" or "within" (got ${show(location)})`)
      if (tag !== undefined && !(typeof tag === "string" && TAG_NAME.test(tag) && !NOT_AN_APP_ROOT.has(tag)))
        problems.push(
          `${path}.tag must be a lower-case HTML element name that is not void or raw text (got ${show(tag)})`,
        )
      if (attrs !== undefined) attributesProblems(`${path}.attrs`, attrs, "Hamur", problems)
    },
  }),
  /** Specifier to URL for modules hosted elsewhere; merged into every document's import map, and `import()` of a key stays external in every build. */
  importMap: /* @__PURE__ */ key<Record<string, string>>({
    default: {},
    check(value, path, problems, config) {
      if (!isObject(value)) return void problems.push(`${path} must be an object of strings (got ${show(value)})`)
      for (const [name, url] of Object.entries(value)) {
        if (name === "") problems.push(`${path} key must not be empty`)
        else if (
          name.startsWith("#hamur-") ||
          (typeof config.appId === "string" && name.startsWith(`#${config.appId}-`))
        )
          problems.push(`${path} key ${show(name)} is reserved for Hamur's chunks`)
        if (!(
          typeof url === "string" &&
          (url.startsWith("/") && !url.startsWith("//") ? true : /^https:\/\/[^\s/]/.test(url))
        ))
          problems.push(
            `${path}[${show(name)}] must be an absolute https: URL or a path starting with "/" (got ${show(url)})`,
          )
      }
    },
  }),
  /** `"strict"` makes the slash significant: `/about/` is a 404 where `/about` is a page. */
  trailingSlash: /* @__PURE__ */ oneOf(TRAILING_SLASH, "ignore"),
  /** `false` matches the static text of page paths in any case and answers 301 to the lower-case path; default `true`. */
  caseSensitive: /* @__PURE__ */ flag(true),
  /** `"hash"` keeps the app path in `location.hash` (`#/about`) and needs `ssr: false`; default `"browser"`. */
  history: /* @__PURE__ */ oneOf(["browser", "hash"], "browser"),
  /** `"lazy"` ships only the root and the pages under a dynamic first segment in the client entry, the rest as route manifest files per first segment; default `"initial"`. */
  routeDiscovery: /* @__PURE__ */ oneOf(["initial", "lazy"], "initial"),
  /** What answers a URL no page matches: `app/pages/_not-found.<ext>` (`"root"`), or first the not-found component of the deepest parent page whose path is a prefix (`"fuzzy"`). */
  notFoundMode: /* @__PURE__ */ oneOf(["root", "fuzzy"], "root"),
  /** The URL schemes, without `:`, a `Link`, `navigate()` or `redirect()` target may carry. */
  linkProtocols: /* @__PURE__ */ key<string[]>({
    default: ["http", "https", "mailto", "tel", "sms"],
    check(value, path, problems) {
      const bad = Array.isArray(value)
        ? value.find((entry) => typeof entry !== "string" || !LINK_PROTOCOL.test(entry.toLowerCase()))
        : value
      if (bad !== undefined) problems.push(`${path} must be an array of URL schemes without ":" (got ${show(bad)})`)
    },
  }),
  /** Id of the element the document writes after the app root for server-rendered teleports. */
  teleportId: /* @__PURE__ */ key<string>({
    default: "teleports",
    check(value, path, problems) {
      if (!(typeof value === "string" && value.length > 0))
        problems.push(`${path} must be a non-empty string (got ${show(value)})`)
    },
  }),
  /** Tag of that element. */
  teleportTag: /* @__PURE__ */ key<string>({
    default: "div",
    check(value, path, problems) {
      if (!(typeof value === "string" && TAG_NAME.test(value)))
        problems.push(`${path} must be an HTML tag name (got ${show(value)})`)
    },
  }),
  /** Extra attributes of that element. */
  teleportAttrs: /* @__PURE__ */ key<Record<string, string>>({
    default: {},
    check: (value, path, problems) => attributesProblems(path, value, "app.teleportId", problems),
  }),
  /** `false` makes every page of an html app script-free and skips the client build. */
  scripts: /* @__PURE__ */ key<boolean>({
    default: true,
    check(value, path, problems) {
      if (typeof value !== "boolean") problems.push(`${path} must be true or false (got ${show(value)})`)
    },
  }),
  /** `crossorigin` on the tags that load Hamur's own scripts and stylesheets; default `false`, `"anonymous"` with `build.sri`. */
  crossOrigin: /* @__PURE__ */ key<"anonymous" | "use-credentials" | false>({
    check(value, path, problems) {
      if (value !== false && !CROSS_ORIGIN.includes(value as string))
        problems.push(
          `${path} must be ${CROSS_ORIGIN.map((entry) => JSON.stringify(entry)).join(", ")} or false (got ${show(value)})`,
        )
    },
  }),
  /** The client cookie jar follows the browser's `cookieStore` `change` event where it exists. */
  cookieStore: /* @__PURE__ */ flag(true),
  /** A prefetch that ran the target's loads adds the `link rel="preload"` of their `head` exports as `rel="prefetch"`; default `false`. */
  prefetchPreloadTags: /* @__PURE__ */ flag(false),
  /** The web app manifest served at `<baseURL>manifest.webmanifest`; unset or `false` serves none. */
  manifest: /* @__PURE__ */ key<WebAppManifest | false>({
    optional: true,
    check(value, path, problems) {
      if (value !== false && !isObject(value)) problems.push(`${path} must be an object or false (got ${show(value)})`)
    },
  }),
  /** The client loader-data cache. */
  data: /* @__PURE__ */ key<
    {
      staleTime?: number
      gcTime?: number
      staleReload?: "blocking" | "background"
      /** `refresh()` when the tab becomes visible, at most once per that many ms. */
      refreshOnFocus?: false | number
      /** `refresh()` on the `online` event. */
      refreshOnReconnect?: boolean
    },
    {
      staleTime: number
      gcTime: number
      staleReload: "blocking" | "background"
      refreshOnFocus: false | number
      refreshOnReconnect: boolean
    }
  >({
    default: {
      staleTime: 0,
      gcTime: 300000,
      staleReload: "blocking",
      refreshOnFocus: false,
      refreshOnReconnect: false,
    },
    check(value, path, problems) {
      if (!isObject(value)) return
      msProblems(`${path}.staleTime`, value.staleTime, problems)
      msProblems(`${path}.gcTime`, value.gcTime, problems)
      const { staleReload, refreshOnFocus } = value
      if (staleReload !== undefined && staleReload !== "blocking" && staleReload !== "background")
        problems.push(`${path}.staleReload must be "blocking" or "background" (got ${show(staleReload)})`)
      if (
        refreshOnFocus !== undefined &&
        refreshOnFocus !== false &&
        !(typeof refreshOnFocus === "number" && Number.isFinite(refreshOnFocus) && refreshOnFocus >= 0)
      ) {
        problems.push(
          `${path}.refreshOnFocus must be false or a finite number of milliseconds, 0 or more (got ${show(refreshOnFocus)})`,
        )
      }
      checkBoolean(`${path}.refreshOnReconnect`, value.refreshOnReconnect, problems)
    },
  }),
  /** `pending` of `useAsyncData` and `useFetch` is also true for an `idle` entry with no data. */
  asyncData: /* @__PURE__ */ key<{ pendingWhenIdle?: boolean }, { pendingWhenIdle: boolean }>({
    default: { pendingWhenIdle: false },
    check(value, path, problems) {
      if (!isObject(value))
        return void problems.push(`${path} must be an object such as { pendingWhenIdle: true } (got ${show(value)})`)
      const { pendingWhenIdle } = value
      if (pendingWhenIdle !== undefined && typeof pendingWhenIdle !== "boolean")
        problems.push(`${path}.pendingWhenIdle must be true or false (got ${show(pendingWhenIdle)})`)
    },
  }),
  /** The class transition of every page swap; `meta.pageTransition` overrides. */
  pageTransition: /* @__PURE__ */ key<false | PageTransition>({ default: false, check: transitionProblems }),
  /** The class transition of a layout swap. */
  layoutTransition: /* @__PURE__ */ key<false | PageTransition>({ default: false, check: transitionProblems }),
  /** Every client navigation runs inside `document.startViewTransition`; `"always"` ignores `prefers-reduced-motion`. */
  viewTransition: /* @__PURE__ */ key<ViewTransitionOption>({
    default: false,
    check(value, path, problems) {
      if (typeof value === "boolean" || value === "always") return
      if (
        isObject(value) &&
        (value.enabled === undefined || typeof value.enabled === "boolean" || value.enabled === "always")
      ) {
        if (value.types !== undefined && !(Array.isArray(value.types) && value.types.every(isViewTransitionType)))
          problems.push(`${path}.types must be an array of non-empty strings without whitespace, not "false"`)
        return
      }
      problems.push(`${path} must be true, false, "always" or { enabled, types? } (got ${show(value)})`)
    },
  }),
  /** Pages keep their component instances when a navigation leaves them; `true` is `{ max: 10 }`, `max` the kept pages of the app; `meta.keepalive` overrides per page. */
  keepalive: /* @__PURE__ */ key<boolean | { max?: number }>({
    default: false,
    check(value, path, problems) {
      if (typeof value === "boolean") return
      if (!isObject(value)) return void problems.push(`${path} must be true, false or { max } (got ${show(value)})`)
      if (value.max !== undefined && !(isInteger(value.max) && value.max > 0))
        problems.push(`${path}.max must be a positive integer (got ${show(value.max)})`)
    },
  }),
  /** Ms a client navigation loads before `pending` turns true, and ms its commit waits after that while the pending state is shown (a pending component on screen, or `pending` read through `useNavigation()`; a Qwik app always counts); `meta.pendingMs` and `meta.pendingMinMs` of the target override. `focus` says where the keyboard goes after a navigation. `scrollKey` keys saved scroll positions by history entry or by pathname. `repaint` waits one frame before a click navigation starts. */
  navigation: /* @__PURE__ */ key<
    {
      pendingMs?: number
      pendingMinMs?: number
      focus?: "heading" | "root" | "none"
      scrollKey?: "entry" | "path"
      repaint?: boolean
    },
    {
      pendingMs: number
      pendingMinMs: number
      focus: "heading" | "root" | "none"
      scrollKey: "entry" | "path"
      repaint: boolean
    }
  >({
    default: { pendingMs: 1000, pendingMinMs: 500, focus: "heading", scrollKey: "entry", repaint: true },
    check(value, path, problems) {
      if (!isObject(value))
        return void problems.push(`${path} must be an object such as { pendingMs: 1000 } (got ${show(value)})`)
      for (const name of ["pendingMs", "pendingMinMs"] as const) msProblems(`${path}.${name}`, value[name], problems)
      if (value.focus !== undefined && !NAVIGATION_FOCUS.includes(value.focus as string))
        problems.push(`${path}.focus must be ${list(NAVIGATION_FOCUS)} (got ${show(value.focus)})`)
      if (value.scrollKey !== undefined && !NAVIGATION_SCROLL_KEY.includes(value.scrollKey as string))
        problems.push(`${path}.scrollKey must be ${list(NAVIGATION_SCROLL_KEY)} (got ${show(value.scrollKey)})`)
      checkBoolean(`${path}.repaint`, value.repaint, problems)
    },
  }),
  /** How a production client finds an app update: ms between two fetches of the version file (`false` turns the interval and the visibility check off), and whether the next navigation after one is a full load. */
  update: /* @__PURE__ */ key<
    { pollInterval?: number | false; reloadOnNavigate?: boolean },
    { pollInterval: number | false; reloadOnNavigate: boolean }
  >({
    default: { pollInterval: 3600000, reloadOnNavigate: true },
    check(value, path, problems) {
      if (!isObject(value))
        return void problems.push(`${path} must be an object such as { pollInterval: 3600000 } (got ${show(value)})`)
      const interval = value.pollInterval
      if (interval !== undefined && interval !== false && !(isInteger(interval) && interval > 0))
        problems.push(
          `${path}.pollInterval must be a positive integer of milliseconds or false (got ${show(interval)})`,
        )
      const reload = value.reloadOnNavigate
      if (reload !== undefined && typeof reload !== "boolean")
        problems.push(`${path}.reloadOnNavigate must be a boolean (got ${show(reload)})`)
    },
  }),
  /** The default of `reloadApp`'s `persistState`, so Hamur's own reloads carry the app state over in `sessionStorage`; reading it back needs no key. */
  restoreState: /* @__PURE__ */ flag(false),
  /** What Hamur does after a chunk error: `"reload"` retries a navigation or start and then reloads, and checks for an app update after a lazy one; `"reload-immediate"` also reloads for a lazy one; `"manual"` reloads nothing and only calls `app:chunkError`. */
  chunkErrors: /* @__PURE__ */ oneOf(["reload", "reload-immediate", "manual"], "reload"),
  /** The route announcer region `#__hamur_announcer`; `false` creates none and announces nothing. */
  routeAnnouncer: /* @__PURE__ */ key<
    false | { politeness?: "polite" | "assertive" | "off" },
    false | { politeness: "polite" | "assertive" | "off" }
  >({
    default: { politeness: "polite" },
    check(value, path, problems) {
      if (value === false) return
      if (!isObject(value))
        return void problems.push(
          `${path} must be false or an object such as { politeness: "polite" } (got ${show(value)})`,
        )
      if (value.politeness !== undefined && !ANNOUNCER_POLITENESS.includes(value.politeness as string))
        problems.push(`${path}.politeness must be ${list(ANNOUNCER_POLITENESS)} (got ${show(value.politeness)})`)
    },
  }),
  /** The defaults of every `Link` and `defineLink`; a prop wins. */
  link: /* @__PURE__ */ key<
    LinkDefaults,
    LinkDefaults & {
      activeClass: string
      exactActiveClass: string
      pendingClass: string
      externalRelAttribute: string | false
      prefetch: boolean
      prefetchDelay: number
    }
  >({
    default: {
      activeClass: "router-link-active",
      exactActiveClass: "router-link-exact-active",
      pendingClass: "router-link-pending",
      externalRelAttribute: "noopener noreferrer",
      prefetch: true,
      prefetchDelay: 0,
    },
    check(value, path, problems) {
      if (!isObject(value))
        return void problems.push(`${path} must be an object such as { activeClass: "on" } (got ${show(value)})`)
      for (const name of ["activeClass", "exactActiveClass", "pendingClass", "prefetchedClass"] as const)
        if (value[name] !== undefined && typeof value[name] !== "string")
          problems.push(`${path}.${name} must be a string (got ${show(value[name])})`)
      const rel = value.externalRelAttribute
      if (rel !== undefined && rel !== false && typeof rel !== "string")
        problems.push(`${path}.externalRelAttribute must be a string or false (got ${show(rel)})`)
      if (value.prefetch !== undefined && typeof value.prefetch !== "boolean")
        problems.push(`${path}.prefetch must be true or false (got ${show(value.prefetch)})`)
      const on = value.prefetchOn
      const triggers =
        isObject(on) &&
        Object.keys(on).every((name) => PREFETCH_TRIGGERS.includes(name) && typeof on[name] === "boolean")
      if (on !== undefined && !(typeof on === "string" && PREFETCH_TRIGGERS.includes(on)) && !triggers)
        problems.push(
          `${path}.prefetchOn must be ${PREFETCH_TRIGGERS.map((name) => JSON.stringify(name)).join(", ")} or an object of those keys (got ${show(on)})`,
        )
      msProblems(`${path}.prefetchDelay`, value.prefetchDelay, problems)
    },
  }),
  /** One `<script type="speculationrules">` in every page document for the links the browser loads as documents; default `false`. */
  speculationRules: /* @__PURE__ */ key<false | SpeculationRules>({
    default: false,
    check(value, path, problems) {
      if (value === false) return
      if (!isObject(value))
        return void problems.push(
          `${path} must be false or an object such as { prefetch: "moderate" } (got ${show(value)})`,
        )
      for (const name of Object.keys(value))
        if (name !== "prefetch" && name !== "prerender")
          problems.push(`${path}.${name} is not an option; use prefetch or prerender`)
      for (const name of ["prefetch", "prerender"]) {
        const eagerness = value[name]
        if (eagerness !== undefined && eagerness !== false && !EAGERNESS.includes(eagerness as string))
          problems.push(
            `${path}.${name} must be ${EAGERNESS.map((entry) => JSON.stringify(entry)).join(", ")} or false (got ${show(eagerness)})`,
          )
      }
    },
  }),
  /** A request whose `user-agent` matches gets its page buffered, so late head tags land in `<head>`; default `HTML_LIMITED_BOTS` from `hamur/server`, `false` streams to every client. */
  htmlLimitedBots: /* @__PURE__ */ key<RegExp | false>({
    default: HTML_LIMITED_BOTS,
    check(value, path, problems) {
      if (value !== false && !(value instanceof RegExp))
        problems.push(`${path} must be a RegExp or false (got ${show(value)})`)
      else if (value instanceof RegExp && (value.global || value.sticky))
        problems.push(
          `${path} must not use the g or y flag, which makes each test start where the last one ended (got ${String(value)})`,
        )
    },
  }),
  /** ms after which a deferred value of a page still pending is rejected with a 504 `Deferred value timed out`; it also caps a buffered render's wait; default `10000`. */
  streamTimeout: /* @__PURE__ */ key<number>({
    default: 10000,
    check(value, path, problems) {
      if (!(Number.isSafeInteger(value) && (value as number) > 0))
        problems.push(`${path} must be a positive integer of milliseconds (got ${show(value)})`)
    },
  }),
} as const

/** The values of `build.sourcemap` and of each of its sides. */
export const SOURCEMAP_MODES = ["none", "linked", "external"] as const
/** The values of `build.clientBundle`. */
export const CLIENT_BUNDLES = ["split", "single", "inline"] as const
/** The values of `build.sri` but `false`. */
export const SRI_ALGORITHMS = ["sha256", "sha384", "sha512"] as const
/** The values of `build.cssModules.localsConvention`. */
export const LOCALS_CONVENTIONS = ["asIs", "camelCase", "camelCaseOnly"] as const
/** A key of `build.serverBundles`. */
const SERVER_BUNDLE_ID = /^[a-z][a-z0-9-]*$/

const CODINGS = ["gzip", "brotli", "zstd"]
const SOURCEMAP_KEYS = ["client", "server", "serverSources"]
const SERVER_LOGGER_CALLS = ["console", "console.log", "console.warn", "console.error"]
const PACKAGE_NAME = /^(?:@[a-z0-9~._-]+\/)?[a-z0-9~._-]+$/

const isOneOf = (values: readonly unknown[], value: unknown): boolean => values.includes(value)

function count(fallback: number): ConfigKey<number, number, false> {
  return key<number>({
    default: fallback,
    check(value, path, problems) {
      if (!(isInteger(value) && value >= 0))
        problems.push(`${path} must be a non-negative integer (got ${show(value)})`)
    },
  })
}

function packageNames(): ConfigKey<string[], string[], false> {
  return key<string[]>({
    default: [],
    check(value, path, problems) {
      if (!Array.isArray(value))
        return void problems.push(`${path} must be an array of package names (got ${show(value)})`)
      for (const entry of value)
        if (typeof entry !== "string" || !PACKAGE_NAME.test(entry))
          problems.push(`${path} entries are package names (got ${show(entry)})`)
    },
  })
}

function sidesProblems(path: string, value: unknown, problems: string[]): void {
  if (!isObject(value)) return void problems.push(`${path} must be an object (got ${show(value)})`)
  for (const side of ["client", "server"]) {
    const entries = value[side]
    if (
      entries !== undefined &&
      !(Array.isArray(entries) && entries.every((entry) => typeof entry === "string" && entry !== ""))
    )
      problems.push(`${path}.${side} must be an array of strings (got ${show(entries)})`)
  }
}

/** The `build` section. */
export const BUILD_CONFIG = {
  minify: /* @__PURE__ */ key<boolean>({
    default: true,
    devDefault: false,
    check: (value, path, problems) => checkBoolean(path, value, problems),
  }),
  /** Bun bytecode in the `bun-compile` executable: unset is `true` there and `false` on every other preset; `true` on another preset fails, `false` builds without it. */
  bytecode: /* @__PURE__ */ key<boolean>({
    optional: true,
    check: (value, path, problems) => checkBoolean(path, value, problems),
  }),
  /** Write `x_google_ignoreList` into each source map, listing the `node_modules` and Hamur runtime sources; default `true`. */
  sourcemapIgnoreList: /* @__PURE__ */ flag(true),
  /** Start the entry, app root, layout and page chunks and their static imports with `//# allFunctionsCalledOnLoad`; default `false`. */
  compileHints: /* @__PURE__ */ flag(false),
  /** Remove the whitespace between block tags in the parts Hamur writes and the html adapter's body; default `false`. */
  minifyHtml: /* @__PURE__ */ flag(false),
  /** Restore an unchanged client and server build from `<cacheDir>/build/` and run only the prerender; default `false`. */
  cache: /* @__PURE__ */ flag(false),
  /** Static preset only: move an inline `useAsyncData(key, () => …)` handler into a client chunk loaded when it runs; default `false`. */
  extractAsyncDataHandlers: /* @__PURE__ */ flag(false),
  /** Precompressed copies of public files (bun and node presets); `true` is all three codings. */
  compressPublic: /* @__PURE__ */ key<boolean | { gzip?: boolean; brotli?: boolean; zstd?: boolean }>({
    default: false,
    check(value, path, problems) {
      const shape = `${path} must be a boolean or { gzip?, brotli?, zstd? } (got ${show(value)})`
      if (!isObject(value)) {
        if (typeof value !== "boolean") problems.push(shape)
        return
      }
      for (const name of Object.keys(value))
        if (!CODINGS.includes(name)) problems.push(`${path}.${name} is not a coding; use gzip, brotli or zstd`)
      if (Object.entries(value).some(([name, entry]) => CODINGS.includes(name) && typeof entry !== "boolean"))
        problems.push(shape)
    },
  }),
  /** Globs, relative to `rootDir`, of extra files copied into `.output/server` beside the traced externals; node-target presets only. Default `[]`. */
  traceInclude: /* @__PURE__ */ key<string[]>({
    default: [],
    check(value, path, problems) {
      if (!Array.isArray(value) || !value.every((glob) => typeof glob === "string" && glob !== ""))
        return void problems.push(`${path} must be an array of globs (got ${show(value)})`)
      for (const glob of value)
        if (glob.startsWith("/") || /^[A-Za-z]:/.test(glob) || glob.split(/[\\/]/).includes(".."))
          problems.push(`${path} ${show(glob)} must be relative to the project root and stay inside it`)
    },
  }),
  /** A CSS `url()` asset of at most this many bytes stays a `data:` URI; a larger one is a hashed file. `0` inlines none. */
  assetsInlineLimit: /* @__PURE__ */ count(4096),
  /** A stylesheet of a first render whose file is at most this many bytes is written into the document as `<style data-hamur-href>`; `0` is off. */
  inlineStyles: /* @__PURE__ */ count(0),
  /** The keys of a `*.module.css` class map and the template of its class names. */
  cssModules: /* @__PURE__ */ key<CssModulesOptions, CssModulesConfig>({
    default: { localsConvention: "asIs", generateScopedName: "[name]_[local]_[hash]" },
    check(value, path, problems) {
      if (!isObject(value)) return void problems.push(`${path} must be an object (got ${show(value)})`)
      for (const name of Object.keys(value))
        if (name !== "localsConvention" && name !== "generateScopedName")
          problems.push(`${path}.${name} is not an option; use localsConvention or generateScopedName`)
      const { localsConvention, generateScopedName } = value
      if (localsConvention !== undefined && !isOneOf(LOCALS_CONVENTIONS, localsConvention))
        problems.push(`${path}.localsConvention must be ${list(LOCALS_CONVENTIONS)} (got ${show(localsConvention)})`)
      if (
        generateScopedName !== undefined &&
        !(
          typeof generateScopedName === "string" &&
          /\[(local|hash)\]/.test(generateScopedName) &&
          /^(?:[A-Za-z0-9_-]|\[(?:name|local|hash)\])+$/.test(generateScopedName)
        )
      ) {
        problems.push(
          `${path}.generateScopedName must be a template such as "[name]_[local]_[hash]": [name], [local] and [hash] with letters, digits, _ and -, holding [local] or [hash] (got ${show(generateScopedName)})`,
        )
      }
    },
  }),
  /** A string mixed into the content hash of every client JS and CSS file; changing it renames them all and no asset. Default `""`. */
  hashSalt: /* @__PURE__ */ key<string>({
    default: "",
    check(value, path, problems) {
      if (typeof value !== "string") problems.push(`${path} must be a string (got ${show(value)})`)
    },
  }),
  /** A client JS chunk larger than this many KiB after minification is named in a warning after the output table; `0` is off. Default `500`. */
  chunkSizeWarningLimit: /* @__PURE__ */ count(500),
  /** Bytes; Bun folds a shared client chunk smaller than this into its importers (`Bun.build` `minChunkSize`); `0` is off. Default `16384`. */
  minChunkSize: /* @__PURE__ */ count(16384),
  /** A third-party license file of the client build, and of the server build with `includeServer`; `true` writes `.output/.hamur-license.md`, `fileName` writes `.output/public/<fileName>` (`.json` is `[{ name, version, identifier, text }]`, any other extension Markdown). Default `false`. */
  license: /* @__PURE__ */ key<boolean | { fileName?: string; includeServer?: boolean }>({
    default: false,
    check(value, path, problems) {
      if (typeof value === "boolean") return
      if (!isObject(value))
        return void problems.push(`${path} must be a boolean or { fileName?, includeServer? } (got ${show(value)})`)
      for (const name of Object.keys(value))
        if (name !== "fileName" && name !== "includeServer")
          problems.push(`${path}.${name} is not an option; use fileName or includeServer`)
      const { fileName } = value
      if (
        fileName !== undefined &&
        !(typeof fileName === "string" && /^[^/\\]+$/.test(fileName) && fileName !== "." && fileName !== "..")
      )
        problems.push(`${path}.fileName must be a file name such as "licenses.json" (got ${show(fileName)})`)
      checkBoolean(`${path}.includeServer`, value.includeServer, problems)
    },
  }),
  /** Extensions, lower case and without a dot, that a script import turns into an asset URL in both bundles, besides the built-in list. Default `[]`. */
  assetsInclude: /* @__PURE__ */ key<string[]>({
    default: [],
    check(value, path, problems) {
      if (!Array.isArray(value))
        return void problems.push(`${path} must be an array of extensions (got ${show(value)})`)
      for (const entry of value) {
        if (typeof entry !== "string" || !/^[a-z0-9]+$/.test(entry))
          problems.push(`${path} entries are extensions without a dot (got ${show(entry)})`)
        else if (BUN_LOADER_EXTENSIONS.has(entry))
          problems.push(
            `${path} cannot list ${show(entry)}: Bun loads .${entry} files itself; import one with ?url for its URL`,
          )
      }
    },
  }),
  /** Package `exports` conditions appended after Hamur's own; the client list also reaches worker builds and the dev client. Default `{}`. */
  conditions: /* @__PURE__ */ key<{ client?: string[]; server?: string[] }>({
    default: {},
    check: (value, path, problems) => sidesProblems(path, value, problems),
  }),
  /** Packages that resolve once, from the app root, in every build and both dev bundlers. Default `[]`. */
  dedupe: /* @__PURE__ */ packageNames(),
  /** Flags that `feature("X")` of `bun:bundle` folds to `true`; every other flag is `false`. Default `[]`. */
  features: /* @__PURE__ */ key<string[]>({
    default: [],
    check(value, path, problems) {
      if (!Array.isArray(value)) return void problems.push(`${path} must be an array of strings (got ${show(value)})`)
      for (const entry of value)
        if (typeof entry !== "string" || !/^\S+$/.test(entry))
          problems.push(`${path} entries are non-empty strings without spaces (got ${show(entry)})`)
    },
  }),
  /** Packages whose barrel files Bun parses lazily, joined with the built-in list, in every `Bun.build`; the dev client bundler has no such option. Default `[]`. */
  optimizeImports: /* @__PURE__ */ packageNames(),
  /** `"debugger"`, names or member paths (`"console"`, `"console.log"`) that Bun's `drop` removes from the production client and worker builds (`client`) or server build (`server`); `hamur dev` keeps every call. Default `{}`. */
  drop: /* @__PURE__ */ key<{ client?: string[]; server?: string[] }>({
    default: {},
    check(value, path, problems) {
      if (!isObject(value)) return void problems.push(`${path} must be an object (got ${show(value)})`)
      for (const side of ["client", "server"]) {
        const entries = value[side]
        if (entries === undefined) continue
        if (!Array.isArray(entries)) {
          problems.push(`${path}.${side} must be an array of strings (got ${show(entries)})`)
          continue
        }
        for (const entry of entries) {
          if (
            typeof entry !== "string" ||
            !(entry === "debugger" || /^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*$/.test(entry))
          )
            problems.push(
              `${path}.${side} entries are "debugger" or a name such as "console" or "console.log" (got ${show(entry)})`,
            )
          else if (side === "server" && SERVER_LOGGER_CALLS.includes(entry))
            problems.push(
              `${path}.server cannot drop ${show(entry)}: the server logger writes through console.log, console.warn and console.error; drop "console.debug" or set server.logLevel`,
            )
        }
      }
    },
  }),
  /** `plugins` join each worker build after the client plugins. */
  worker: /* @__PURE__ */ key<{ plugins?: BunPlugin[] }, { plugins: BunPlugin[] }>({
    default: { plugins: [] },
    check(value, path, problems) {
      if (!isObject(value)) return void problems.push(`${path} must be an object (got ${show(value)})`)
      const { plugins } = value
      if (
        plugins !== undefined &&
        !(
          Array.isArray(plugins) &&
          plugins.every(
            (entry) => isObject(entry) && typeof entry.name === "string" && typeof entry.setup === "function",
          )
        )
      )
        problems.push(`${path}.plugins must be an array of Bun plugins (got ${show(plugins)})`)
    },
  }),
  /** Specifiers the client or the server build refuses; a string matches the whole specifier or a `<string>/…` subpath, a `RegExp` is tested against the specifier. */
  importProtection: /* @__PURE__ */ key<ImportProtectionConfig>({
    default: {},
    check(value, path, problems) {
      if (!isObject(value)) return
      for (const side of ["client", "server"]) {
        const protection = value[side]
        if (protection === undefined) continue
        if (!isObject(protection)) problems.push(`${path}.${side} must be an object (got ${show(protection)})`)
        else if (
          protection.deny !== undefined &&
          !(
            Array.isArray(protection.deny) &&
            protection.deny.every((entry) => typeof entry === "string" || entry instanceof RegExp)
          )
        ) {
          problems.push(`${path}.${side}.deny must be an array of strings and RegExps (got ${show(protection.deny)})`)
        }
      }
    },
  }),
  /** Run `hamur typecheck` before bundling and stop the build on type errors; default `false`. */
  typecheck: /* @__PURE__ */ flag(false),
  /** Server bundle branches, branch id to the route-rule patterns of its pages; a page no pattern names stays in the main bundle. */
  serverBundles: /* @__PURE__ */ key<Record<string, string[]>>({
    default: {},
    check(value, path, problems) {
      if (!isObject(value))
        return void problems.push(`${path} must be an object of branch ids to page patterns (got ${show(value)})`)
      for (const [id, patterns] of Object.entries(value)) {
        if (!SERVER_BUNDLE_ID.test(id)) problems.push(`${path}.${id} must match ${SERVER_BUNDLE_ID}`)
        if (!Array.isArray(patterns) || !patterns.every((pattern) => typeof pattern === "string"))
          problems.push(`${path}.${id} must be an array of route patterns (got ${show(patterns)})`)
        else
          for (const pattern of patterns) {
            const problem = routeRulePatternProblem(pattern)
            if (problem) problems.push(`${path}.${id}: ${problem}`)
          }
      }
    },
  }),
  /** A mode is the shorthand for both bundles, with sources (`"external"`: client `"external"`, server `"linked"`); the object sets each side. */
  sourcemap: /* @__PURE__ */ key<(typeof SOURCEMAP_MODES)[number] | SourcemapSides>({
    default: {},
    devDefault: "linked",
    check(value, path, problems) {
      if (isOneOf(SOURCEMAP_MODES, value)) return
      if (!isObject(value))
        return void problems.push(
          `${path} must be ${list(SOURCEMAP_MODES).replace(/ or ([^ ]*)$/, ", $1")} or an object { client?, server?, serverSources? } (got ${show(value)})`,
        )
      for (const name of Object.keys(value))
        if (!SOURCEMAP_KEYS.includes(name))
          problems.push(
            `${path} has no key ${JSON.stringify(name)} (keys: ${SOURCEMAP_KEYS.map((entry) => JSON.stringify(entry)).join(", ")})`,
          )
      for (const side of ["client", "server"]) {
        const mode = value[side]
        if (mode !== undefined && !isOneOf(SOURCEMAP_MODES, mode))
          problems.push(`${path}.${side} must be ${list(SOURCEMAP_MODES)} (got ${show(mode)})`)
      }
      if (value.serverSources !== undefined && typeof value.serverSources !== "boolean")
        problems.push(`${path}.serverSources must be a boolean (got ${show(value.serverSources)})`)
      else if (value.serverSources === true && value.server === "none")
        problems.push(`${path}.serverSources is true but ${path}.server is "none"`)
    },
  }),
  /** `"split"` chunks and an import map; `"single"` one client JS and one CSS file; `"inline"` (`ssr: false`, static preset) one `index.html` holding both. Default `"split"`. */
  clientBundle: /* @__PURE__ */ oneOf(CLIENT_BUNDLES, "split"),
  /**
   * Subresource Integrity on the entry script, `modulepreload` and stylesheet links and in the import map;
   * default `false`, `"sha384"` under `server.csp` in `hash` or `auto` mode with `strictDynamic` on.
   */
  sri: /* @__PURE__ */ key<(typeof SRI_ALGORITHMS)[number] | false>({
    check(value, path, problems) {
      if (value !== false && !isOneOf(SRI_ALGORITHMS, value))
        problems.push(
          `${path} must be ${SRI_ALGORITHMS.map((entry) => JSON.stringify(entry)).join(", ")} or false (got ${show(value)})`,
        )
    },
  }),
  define: /* @__PURE__ */ key<Record<string, string>>({ default: {} }),
  plugins: /* @__PURE__ */ key<BunPlugin[]>({ default: [] }),
  external: /* @__PURE__ */ key<string[]>({ default: [] }),
} as const

/** The values of `server.logLevel` and of the top-level `logLevel`. */
export const LOG_LEVELS: readonly string[] = ["trace", "debug", "info", "warn", "error", "fatal", "silent"]
/** The values of `server.logFormat`. */
const LOG_FORMATS = ["json", "pretty", false] as const
/** The values of `server.passwordHash.algorithm`. */
const PASSWORD_ALGORITHMS = ["pbkdf2-sha256", "argon2id"] as const
/** The values of `server.csp.mode`. */
export const CSP_MODES = ["auto", "nonce", "hash"] as const
/** The keys of `server.pubsub`. */
export const PUBSUB_KEYS = ["driver", "url", "channelPrefix"]
const COOP_VALUES = ["same-origin", "same-origin-allow-popups", "noopener-allow-popups", "unsafe-none"] as const
const COEP_VALUES = ["require-corp", "credentialless", "unsafe-none"] as const

function positiveInteger(fallback: number): ConfigKey<number, number, false> {
  return key<number>({
    default: fallback,
    check(value, path, problems) {
      if (!(isInteger(value) && value > 0)) problems.push(`${path} must be a positive integer (got ${show(value)})`)
    },
  })
}

function optionalFlag(): ConfigKey<boolean, boolean, true> {
  return key<boolean>({ optional: true, check: (value, path, problems) => checkBoolean(path, value, problems) })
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

const HSTS_KEYS = ["maxAge", "includeSubDomains", "preload"]
const HSTS_PRELOAD_MIN_AGE = 31536000
const PERMISSIONS_FEATURE = /^[a-z][a-z0-9-]*$/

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
export const CSP_DIRECTIVE_NAME = /^[a-z][a-z-]*$/
/** CSP3 and the directives it keeps from CSP2; another name warns once at load. */
export const CSP_DIRECTIVES = /* @__PURE__ */ new Set([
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
  if (csp.mode !== undefined && !isOneOf(CSP_MODES, csp.mode))
    problems.push(`server.csp.mode must be one of ${quoted(CSP_MODES)} (got ${show(csp.mode)})`)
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

function pubsubProblems(pubsub: unknown, problems: string[]): void {
  if (pubsub === undefined || pubsub === false) return
  const shape = 'server.pubsub must be false or { driver: "redis", url?, channelPrefix? }'
  if (!isObject(pubsub) || Object.keys(pubsub).some((key) => !PUBSUB_KEYS.includes(key)))
    return void problems.push(shape)
  if (pubsub.driver !== "redis") problems.push(`server.pubsub.driver must be "redis" (got ${show(pubsub.driver)})`)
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

/** The `server` section. */
export const SERVER_CONFIG = {
  trustProxy: /* @__PURE__ */ flag(false),
  /** How `getRequestIP(event)` without options finds the client address; unset, the preset's address. `trustedHops` from 1 to 10. */
  requestIP: /* @__PURE__ */ key<{ xForwardedFor?: boolean; trustedHops?: number }>({
    optional: true,
    check(value, path, problems) {
      if (!isObject(value))
        return void problems.push(
          `${path} must be { xForwardedFor?: boolean, trustedHops?: number } (got ${show(value)})`,
        )
      for (const name of Object.keys(value))
        if (name !== "xForwardedFor" && name !== "trustedHops")
          problems.push(`${path}.${name} is not an option; use xForwardedFor or trustedHops`)
      checkBoolean(`${path}.xForwardedFor`, value.xForwardedFor, problems)
      const hops = value.trustedHops
      if (hops !== undefined && !(typeof hops === "number" && Number.isInteger(hops) && hops >= 1 && hops <= 10))
        problems.push(`${path}.trustedHops must be an integer from 1 to 10 (got ${show(hops)})`)
    },
  }),
  /** The hosts whose `x-forwarded-host` `getRequestURL` takes under `trustProxy`; `true` takes any. */
  allowedHosts: /* @__PURE__ */ key<string[] | true>({
    default: true,
    check: (value, path, problems) => allowedHostsProblems(path, value, problems),
  }),
  maxBodySize: /* @__PURE__ */ positiveInteger(1048576),
  /** Bytes of a request body the bun and node presets accept before the handler runs. Default 134217728. */
  maxRequestBodySize: /* @__PURE__ */ positiveInteger(134217728),
  /** The most bytes of the shared client files (the client entry and what every page loads) the bun preset registers as `Bun.serve` `routes`; every other file is served by the handler, and `0` registers none. Default 52428800. */
  staticRoutesMax: /* @__PURE__ */ key<number>({
    default: 52428800,
    check(value, path, problems) {
      if (!(isInteger(value) && value >= 0))
        problems.push(`${path} must be a non-negative integer of bytes (got ${show(value)})`)
    },
  }),
  /** The bun and node presets serve HTTPS; each value is PEM text, or a path when it does not start with `-----BEGIN`. Env `HAMUR_SSL_KEY` and `HAMUR_SSL_CERT` win. */
  https: /* @__PURE__ */ key<{ key: string; cert: string; ca?: string; passphrase?: string }>({
    optional: true,
    check(value, path, problems) {
      if (!isObject(value))
        return void problems.push(`${path} must be { key, cert, ca?, passphrase? } (got ${show(value)})`)
      for (const name of Object.keys(value))
        if (!["key", "cert", "ca", "passphrase"].includes(name))
          problems.push(`${path}.${name} is not an option; use key, cert, ca or passphrase`)
      for (const name of ["key", "cert"])
        if (typeof value[name] !== "string" || value[name] === "")
          problems.push(`${path}.${name} must be PEM text or a file path (got ${show(value[name])})`)
      for (const name of ["ca", "passphrase"])
        if (value[name] !== undefined && typeof value[name] !== "string")
          problems.push(`${path}.${name} must be a string (got ${show(value[name])})`)
    },
  }),
  /** The bun and node presets listen on this Unix socket instead of `PORT`. Env `HAMUR_UNIX_SOCKET` wins. */
  unix: /* @__PURE__ */ key<string>({
    optional: true,
    check(value, path, problems) {
      if (typeof value !== "string" || value === "")
        problems.push(`${path} must be a non-empty string path (got ${show(value)})`)
    },
  }),
  /** The `bun` preset also serves HTTP/2 on the port: over TLS by ALPN, without TLS by prior knowledge (h2c). Env `HAMUR_HTTP2` wins. Experimental in Bun. Default `false`. */
  http2: /* @__PURE__ */ optionalFlag(),
  /** The `bun` preset also listens for HTTP/3 (QUIC) on the same port number over UDP; needs TLS and no Unix socket. Env `HAMUR_HTTP3` wins. Experimental in Bun. Default `false`. */
  http3: /* @__PURE__ */ key<boolean>({
    optional: true,
    check(value, path, problems, config) {
      checkBoolean(path, value, problems)
      const unix = valueAt(config, "server.unix")
      if (value === true && typeof unix === "string" && unix !== "")
        problems.push(
          "server.http3 and server.unix cannot both be set: HTTP/3 listens on UDP and a Unix socket has no port",
        )
    },
  }),
  /** An absolute `http:` or `https:` URL; a request no public file, server route or page answers is proxied there instead of the 404. Unset by default. */
  fallbackProxy: /* @__PURE__ */ key<string>({
    optional: true,
    check(value, path, problems) {
      if (!isHttpUrl(value)) problems.push(`${path} must be an absolute http: or https: URL (got ${show(value)})`)
    },
  }),
  openapi: /* @__PURE__ */ key<
    boolean | OpenAPIConfig,
    | false
    | (OpenAPIConfig & {
        path: string
        ui: false | { provider: "scalar" | "swagger"; path: string }
        prerender: boolean
      })
  >({ default: false }),
  graphql: /* @__PURE__ */ key<boolean | GraphQLConfig, false | ResolvedGraphQLConfig>({ default: false }),
  /** `false` sends none of the three security headers; an object is merged over them, `false` removing one. The resolved config holds the headers sent, names in lower case; `{}` for `false`. */
  securityHeaders: /* @__PURE__ */ key<
    | boolean
    | {
        /** `Strict-Transport-Security` on every answer except under `hamur dev`; `true` is `{ maxAge: 63072000 }`. Default off. */
        hsts?: boolean | { maxAge?: number; includeSubDomains?: boolean; preload?: boolean }
        /** Feature name to allowlist of `"self"`, `"*"` or origins; `{ camera: [] }` sends `camera=()`. */
        permissionsPolicy?: Record<string, string[]>
        crossOriginOpenerPolicy?: (typeof COOP_VALUES)[number] | false
        crossOriginEmbedderPolicy?: (typeof COEP_VALUES)[number] | false
        /** A header name: a string replaces or adds it and wins over a typed key for the same header; `false` removes it. */
        [header: string]:
          | string
          | boolean
          | { maxAge?: number; includeSubDomains?: boolean; preload?: boolean }
          | Record<string, string[]>
          | undefined
      },
    Record<string, string>
  >({
    default: true,
    check(value, path, problems) {
      if (typeof value === "boolean") return
      if (!isObject(value))
        return void problems.push(`${path} must be a boolean or an object of header names (got ${show(value)})`)
      for (const [name, entry] of Object.entries(value)) {
        const label = `${path}[${JSON.stringify(name)}]`
        if (name === "hsts") problems.push(...hstsProblems(entry))
        else if (name === "permissionsPolicy") problems.push(...permissionsPolicyProblems(entry))
        else if (name === "crossOriginOpenerPolicy" || name === "crossOriginEmbedderPolicy") {
          const values = name === "crossOriginOpenerPolicy" ? COOP_VALUES : COEP_VALUES
          if (entry !== undefined && entry !== false && !isOneOf(values, entry))
            problems.push(`${path}.${name} must be false or one of ${quoted(values)} (got ${show(entry)})`)
        } else if (!HEADER_NAME.test(name)) problems.push(`${label} is not a header name`)
        else if (entry !== false && typeof entry !== "string")
          problems.push(`${label} must be a string or false (got ${show(entry)})`)
        else if (typeof entry === "string" && /[\r\n]/.test(entry))
          problems.push(`${label} cannot contain a line break`)
      }
    },
  }),
  /** `false` turns the origin check off; `allow` lists the origins whose cross-origin posts pass. */
  originCheck: /* @__PURE__ */ key<boolean | { allow?: string[] }, false | { allow: string[] }>({
    default: true,
    check(value, path, problems) {
      if (typeof value === "boolean") return
      if (!isObject(value))
        return void problems.push(`${path} must be a boolean or { allow?: string[] } (got ${show(value)})`)
      for (const name of Object.keys(value))
        if (name !== "allow") problems.push(`${path}.${name} is not an option; use allow`)
      const allow = value.allow
      if (allow !== undefined && !Array.isArray(allow))
        problems.push(`${path}.allow must be an array of origins (got ${show(allow)})`)
      else
        for (const entry of allow ?? [])
          if (!isOrigin(entry))
            problems.push(
              `${path}.allow entry ${show(entry)} must be an origin such as ${JSON.stringify(originOf(entry))}`,
            )
    },
  }),
  /** An ETag for a `GET` or `HEAD` `200` answer with a string, bytes or JSON body of at most 1 MiB; `true` is `"weak"`. Default `false`. */
  etag: /* @__PURE__ */ key<boolean | "weak" | "strong", false | "weak" | "strong">({
    default: false,
    check(value, path, problems) {
      if (typeof value !== "boolean" && value !== "weak" && value !== "strong")
        problems.push(`${path} must be a boolean, "weak" or "strong" (got ${show(value)})`)
    },
  }),
  /** A `103 Early Hints` on node and a `Link` header on every preset for a page's stylesheets and module preloads. Default `false`. */
  earlyHints: /* @__PURE__ */ flag(false),
  /** Compresses dynamic answers on the bun and node presets; `true` is `{ threshold: 1024, encodings: ["zstd", "br", "gzip"] }`. Other presets: the host compresses. */
  compress: /* @__PURE__ */ key<
    boolean | { threshold?: number; encodings?: CompressCoding[] },
    false | CompressOptions
  >({
    default: true,
    check(value, path, problems) {
      if (typeof value === "boolean") return
      if (!isObject(value))
        return void problems.push(`${path} must be a boolean or { threshold?, encodings? } (got ${show(value)})`)
      for (const name of Object.keys(value))
        if (name !== "threshold" && name !== "encodings")
          problems.push(`${path}.${name} is not an option; use threshold or encodings`)
      const threshold = value.threshold
      if (threshold !== undefined && (typeof threshold !== "number" || !Number.isInteger(threshold) || threshold < 0))
        problems.push(`${path}.threshold must be a non-negative integer (got ${show(threshold)})`)
      const encodings = value.encodings
      if (encodings !== undefined && (!Array.isArray(encodings) || encodings.length === 0))
        problems.push(
          `${path}.encodings must be a non-empty array of "zstd", "br", "gzip" or "deflate" (got ${show(encodings)})`,
        )
      else
        for (const entry of encodings ?? [])
          if (entry !== "zstd" && entry !== "br" && entry !== "gzip" && entry !== "deflate")
            problems.push(`${path}.encodings entry ${show(entry)} is not a coding; use zstd, br, gzip or deflate`)
    },
  }),
  /** The Content-Security-Policy Hamur writes on every HTML document; `false` (default) writes none. The resolved config holds the base policy with `directives` merged over it, a removed directive left out. */
  csp: /* @__PURE__ */ key<
    | false
    | {
        /** `nonce` per request, `hash` of each inline script, `auto` (default) hash for prerendered and `swr`/`cache` pages, nonce for the rest. */
        mode?: (typeof CSP_MODES)[number]
        /** Merged over the base policy, a directive's list replaced; `false` removes a directive. */
        directives?: Record<string, string[] | false>
        /** `'strict-dynamic'` on nonce pages; default `true`. */
        strictDynamic?: boolean
        /** Sends `Content-Security-Policy-Report-Only`; `hamur dev` always does. */
        reportOnly?: boolean
        /** `report-uri` and `report-to hamur` toward the reports endpoint, and `Reporting-Endpoints`; mounts the endpoint even with `clientReports` off. */
        report?: boolean
        /** `require-trusted-types-for 'script'` and `trusted-types hamur`, the adapter's policies, then `policies`. */
        trustedTypes?: boolean | { policies: string[] }
      },
    false | ResolvedCsp
  >({
    default: false,
    check(value, path, problems, config) {
      problems.push(...cspProblems(value))
      if (!isObject(value) || value.report !== true) return
      for (const name of ["app.baseURL", "server.clientReports.path"]) {
        const held = valueAt(config, name)
        const character = typeof held === "string" ? held.match(/[\s;,"\x00-\x1f\x7f]/)?.[0] : undefined
        if (character)
          problems.push(
            `${name} ${JSON.stringify(held)} holds ${JSON.stringify(character)}, which cannot go into the report-uri of server.csp.report`,
          )
      }
    },
  }),
  /** Run every request inside the request context, so `useEvent()` works; `false` leaves it to tracing alone. Default `true`. */
  asyncContext: /* @__PURE__ */ flag(true),
  /** Level of the server logger; env `HAMUR_LOG_LEVEL` overrides at run time. */
  logLevel: /* @__PURE__ */ key<LogLevel | "silent">({
    default: "info",
    check(value, path, problems) {
      if (!isOneOf(LOG_LEVELS, value))
        problems.push(`${path} must be one of ${quoted(LOG_LEVELS)} (got ${show(value)})`)
    },
  }),
  /** Format of the default log sink, `false` for none; env `HAMUR_LOG_FORMAT` overrides. */
  logFormat: /* @__PURE__ */ key<(typeof LOG_FORMATS)[number]>({
    default: "json",
    devDefault: "pretty",
    check(value, path, problems) {
      if (!isOneOf(LOG_FORMATS, value))
        problems.push(`${path} must be one of ${quoted(LOG_FORMATS)} (got ${show(value)})`)
    },
  }),
  /** Key names added to the built-in redact list. */
  logRedact: /* @__PURE__ */ key<string[]>({
    default: [],
    check(value, path, problems) {
      if (!(Array.isArray(value) && value.every((name) => typeof name === "string" && name.length > 0)))
        problems.push(`${path} must be an array of non-empty strings (got ${show(value)})`)
    },
  }),
  /** A log sink posting OTLP logs; `true` is `{}`. */
  logOtlp: /* @__PURE__ */ key<boolean | LogOtlpConfig, false | LogOtlpConfig>({
    default: false,
    check(value, path, problems) {
      const logOtlp = switchObject(path, value, ["endpoint", "headers", "timeout", "batch"], problems)
      if (!logOtlp) return
      checkOtlpFields(path, logOtlp, problems)
      if (logOtlp.batch !== undefined && !(isInteger(logOtlp.batch) && logOtlp.batch > 0))
        problems.push(`${path}.batch must be a positive integer (got ${show(logOtlp.batch)})`)
    },
  }),
  requestLog: /* @__PURE__ */ key<boolean | RequestLogConfig, false | Required<RequestLogConfig>>({
    default: false,
    devDefault: true,
    check(value, path, problems) {
      const requestLog = switchObject(path, value, ["query", "assets", "skip"], problems)
      if (!requestLog) return
      checkBoolean(`${path}.query`, requestLog.query, problems)
      checkBoolean(`${path}.assets`, requestLog.assets, problems)
      const skip = requestLog.skip
      if (skip !== undefined && !(Array.isArray(skip) && skip.every((entry) => typeof entry === "string")))
        problems.push(`${path}.skip must be an array of path patterns (got ${show(skip)})`)
    },
  }),
  requestIdHeader: /* @__PURE__ */ key<string>({
    default: "x-request-id",
    check(value, path, problems) {
      if (!(typeof value === "string" && HEADER_NAME.test(value)))
        problems.push(`${path} must be a header name (got ${show(value)})`)
    },
  }),
  tracing: /* @__PURE__ */ key<
    boolean | TracingConfig,
    false | (Required<Omit<TracingConfig, "serviceName">> & { serviceName?: string })
  >({
    default: false,
    check(value, path, problems) {
      const tracing = switchObject(
        path,
        value,
        ["sample", "trustIncoming", "propagate", "serviceName", "otlp", "bodyTiming"],
        problems,
      )
      if (!tracing) return
      checkRatio(`${path}.sample`, tracing.sample, problems)
      checkBoolean(`${path}.trustIncoming`, tracing.trustIncoming, problems)
      checkBoolean(`${path}.bodyTiming`, tracing.bodyTiming, problems)
      const propagate = tracing.propagate
      if (Array.isArray(propagate)) {
        for (const entry of propagate)
          if (!isOrigin(entry))
            problems.push(
              `${path}.propagate entry ${show(entry)} must be an origin such as ${JSON.stringify(originOf(entry))}`,
            )
      } else if (propagate !== undefined && typeof propagate !== "boolean") {
        problems.push(`${path}.propagate must be a boolean or an array of origins (got ${show(propagate)})`)
      }
      if (tracing.serviceName !== undefined && typeof tracing.serviceName !== "string")
        problems.push(`${path}.serviceName must be a string (got ${show(tracing.serviceName)})`)
      checkOtlp(`${path}.otlp`, tracing.otlp, problems)
    },
  }),
  metrics: /* @__PURE__ */ key<
    boolean | MetricsConfig,
    | false
    | { interval: number; prometheus: false | { path: string; token?: string | false }; otlp?: false | OtlpConfig }
  >({
    default: false,
    check(value, path, problems) {
      const metrics = switchObject(path, value, ["interval", "prometheus", "otlp"], problems)
      if (!metrics) return
      const interval = metrics.interval
      if (interval !== undefined && !(isInteger(interval) && interval >= 1000))
        problems.push(`${path}.interval must be an integer of at least 1000 (got ${show(interval)})`)
      checkOtlp(`${path}.otlp`, metrics.otlp, problems)
      const prometheus = switchObject(`${path}.prometheus`, metrics.prometheus, ["path", "token"], problems)
      if (!prometheus) return
      checkPath(`${path}.prometheus.path`, prometheus.path, problems)
      const token = prometheus.token
      if (token !== undefined && token !== false && !(typeof token === "string" && token.length > 0))
        problems.push(`${path}.prometheus.token must be a non-empty string or false (got ${show(token)})`)
    },
  }),
  serverTiming: /* @__PURE__ */ key<boolean>({
    default: false,
    devDefault: true,
    check: (value, path, problems) => checkBoolean(path, value, problems),
  }),
  clientReports: /* @__PURE__ */ key<boolean | ClientReportsConfig, false | Required<ClientReportsConfig>>({
    default: false,
    check(value, path, problems) {
      const reports = switchObject(
        path,
        value,
        ["path", "errors", "vitals", "maxPerPage", "navigations", "chunks", "traces"],
        problems,
      )
      if (!reports) return
      checkPath(`${path}.path`, reports.path, problems)
      checkBoolean(`${path}.errors`, reports.errors, problems)
      checkBoolean(`${path}.navigations`, reports.navigations, problems)
      checkBoolean(`${path}.chunks`, reports.chunks, problems)
      checkBoolean(`${path}.traces`, reports.traces, problems)
      checkRatio(`${path}.vitals`, reports.vitals, problems, true)
      const max = reports.maxPerPage
      if (max !== undefined && !(isInteger(max) && max > 0))
        problems.push(`${path}.maxPerPage must be a positive integer (got ${show(max)})`)
    },
  }),
  /** `true` is `{ path: "/_hamur/health" }`, below `app.baseURL`. */
  health: /* @__PURE__ */ key<boolean | { path?: string }, false | { path: string }>({
    default: false,
    check(value, path, problems) {
      const health = switchObject(path, value, ["path"], problems)
      if (health) checkPath(`${path}.path`, health.path, problems)
    },
  }),
  /** The server answers 503 while the key `hamur:maintenance` of the mount is set by `hamur down`; `true` is `{ storage: "data" }`. */
  maintenance: /* @__PURE__ */ key<boolean | { storage?: string }, false | { storage: string }>({
    default: false,
    check(value, path, problems) {
      const maintenance = switchObject(path, value, ["storage"], problems)
      if (
        maintenance &&
        maintenance.storage !== undefined &&
        !(typeof maintenance.storage === "string" && maintenance.storage !== "")
      )
        problems.push(`${path}.storage must be a storage mount name (got ${show(maintenance.storage)})`)
    },
  }),
  /** What `hashPassword` writes; `iterations` (pbkdf2-sha256 only) from 600000 to 10000000; `argon2id` on the bun preset only. */
  passwordHash: /* @__PURE__ */ key<
    { algorithm?: (typeof PASSWORD_ALGORITHMS)[number]; iterations?: number },
    { algorithm: (typeof PASSWORD_ALGORITHMS)[number]; iterations: number }
  >({
    default: { algorithm: "pbkdf2-sha256" },
    check(value, path, problems) {
      if (!isObject(value)) return void problems.push(`${path} must be an object (got ${show(value)})`)
      const { algorithm, iterations } = value
      if (algorithm !== undefined && !isOneOf(PASSWORD_ALGORITHMS, algorithm))
        problems.push(`${path}.algorithm must be ${list(PASSWORD_ALGORITHMS)} (got ${show(algorithm)})`)
      if (iterations === undefined) return
      if (algorithm === "argon2id") problems.push(`${path}.iterations is read for pbkdf2-sha256 only`)
      else if (!(isInteger(iterations) && iterations >= 600_000 && iterations <= 10_000_000))
        problems.push(`${path}.iterations must be an integer from 600000 to 10000000 (got ${show(iterations)})`)
    },
  }),
  /** `profiles` adds named lifetimes to the built-in ones, `defaults` is merged under every cached function, handler and rule, `statusHeader` sends the cache status as `x-hamur-cache` or the header it names; default on in `hamur dev`, off in a build. */
  cache: /* @__PURE__ */ key<
    { profiles?: Record<string, CacheProfile>; defaults?: CacheDefaults; statusHeader?: boolean | string },
    { profiles: Record<string, CacheProfile>; defaults: CacheDefaults; statusHeader: boolean | string }
  >({
    default: { profiles: {}, defaults: {}, statusHeader: false },
    devDefault: { profiles: {}, defaults: {}, statusHeader: true },
  }),
  /** `POST <baseURL>_hamur/revalidate` (or `path` under the base) with `Authorization: Bearer <token>`; the token defaults to `HAMUR_REVALIDATE_TOKEN`, at least 32 characters. Default `false`. */
  revalidate: /* @__PURE__ */ key<false | { token?: Secret; path?: string }>({
    default: false,
    check: (value, _path, problems) => revalidateProblems(value, problems),
  }),
  /** Credentials with which `revalidateTag` and `revalidatePath` purge the host's CDN by tag; each is read by its own preset only. */
  cdnPurge: /* @__PURE__ */ key<CdnPurgeConfig>({
    default: {},
    check: (value, _path, problems) => cdnPurgeProblems(value, problems),
  }),
  /** Carries `publish`, `peer.publish` and the cache invalidations between instances through Redis (`Bun.redis`, the bun preset only); `url` defaults to `REDIS_URL`, `channelPrefix` to `"hamur:"`. Default `false`. */
  pubsub: /* @__PURE__ */ key<false | { driver: "redis"; url?: string; channelPrefix?: string }, false | PubsubConfig>({
    default: false,
    check: (value, _path, problems) => pubsubProblems(value, problems),
  }),
  /** A socket route at `<baseURL>_hamur/synced` (or `path` under the base) that keeps one JSON value per room and key, at most `maxKeys` (10000) of them and `maxSubscriptions` (1000) per socket; bun, node and cloudflare `"durable"`. Default `false`. The resolved config holds `true` as `{}`; the handler fills `path` and `maxKeys`. */
  syncedState: /* @__PURE__ */ key<
    boolean | { path?: string; maxKeys?: number; maxSubscriptions?: number },
    false | { path?: string; maxKeys?: number; maxSubscriptions?: number }
  >({
    default: false,
    check: (value, _path, problems) => syncedStateProblems(value, problems),
  }),
} as const

const INDICATOR_POSITIONS = ["bottom-left", "bottom-right"] as const

function devHandlersProblems(handlers: unknown, path: string, problems: string[]): void {
  if (!Array.isArray(handlers))
    return void problems.push(`${path} must be an array of { route, handler } (got ${show(handlers)})`)
  handlers.forEach((entry: unknown, index) => {
    const at = `${path}[${index}]`
    if (!isObject(entry)) return void problems.push(`${at} must be { route, handler } (got ${show(entry)})`)
    for (const key of Object.keys(entry))
      if (key !== "route" && key !== "handler") problems.push(`${at}.${key} is not an option`)
    if (typeof entry.route !== "string" || !entry.route.startsWith("/"))
      problems.push(`${at}.route ${show(entry.route)} must start with "/"`)
    if (!(typeof entry.handler === "string" && entry.handler.length > 0))
      problems.push(`${at}.handler must be a file path (got ${show(entry.handler)})`)
  })
}

/** The `devServer` section. */
export const DEV_SERVER_CONFIG = {
  port: /* @__PURE__ */ key<number>({
    default: 3000,
    check(value, path, problems) {
      if (!(isInteger(value) && value >= 0 && value <= 65535))
        problems.push(`${path} must be an integer from 0 to 65535 (got ${show(value)})`)
    },
  }),
  host: /* @__PURE__ */ key<string>({ default: "localhost" }),
  open: /* @__PURE__ */ key<boolean | string, false | string>({
    default: false,
    check(value, path, problems) {
      if (
        typeof value !== "boolean" &&
        !(typeof value === "string" && value.startsWith("/") && !value.startsWith("//"))
      )
        problems.push(`${path} must be a boolean or a path starting with "/" (got ${show(value)})`)
    },
  }),
  https: /* @__PURE__ */ key<boolean | DevServerHttps>({
    optional: true,
    check(value, path, problems) {
      if (typeof value !== "boolean" && !isObject(value))
        problems.push(`${path} must be a boolean or { key, cert, ca?, passphrase? } (got ${show(value)})`)
    },
  }),
  allowedHosts: /* @__PURE__ */ key<string[] | true>({
    default: [],
    check: (value, path, problems) => allowedHostsProblems(path, value, problems),
  }),
  prefetch: /* @__PURE__ */ flag(false),
  tasks: /* @__PURE__ */ flag(false),
  hmr: /* @__PURE__ */ flag(true),
  timing: /* @__PURE__ */ flag(true),
  console: /* @__PURE__ */ key<boolean | "warn" | "error">({
    default: true,
    check(value, path, problems) {
      if (typeof value !== "boolean" && value !== "warn" && value !== "error")
        problems.push(`${path} must be true, false, "warn" or "error" (got ${show(value)})`)
    },
  }),
  ssrLogs: /* @__PURE__ */ flag(true),
  logFetches: /* @__PURE__ */ key<boolean | { fullUrl: boolean }>({
    default: true,
    check(value, path, problems) {
      if (typeof value !== "boolean" && !(isObject(value) && typeof value.fullUrl === "boolean"))
        problems.push(`${path} must be a boolean or { fullUrl: boolean } (got ${show(value)})`)
    },
  }),
  indicator: /* @__PURE__ */ key<false | { position: (typeof INDICATOR_POSITIONS)[number] }>({
    default: { position: "bottom-left" },
    check(value, path, problems) {
      if (value === false) return
      if (!isObject(value)) return void problems.push(`${path} must be false or { position } (got ${show(value)})`)
      if (value.position !== undefined && !isOneOf(INDICATOR_POSITIONS, value.position))
        problems.push(`${path}.position must be ${list(INDICATOR_POSITIONS)} (got ${show(value.position)})`)
    },
  }),
  hydrationMismatch: /* @__PURE__ */ key<HydrationMismatchMode>({
    default: "overlay",
    check(value, path, problems) {
      if (!isHydrationMismatchMode(value))
        problems.push(`${path} must be "overlay", "console" or false (got ${show(value)})`)
    },
  }),
  chromeWorkspace: /* @__PURE__ */ flag(true),
  updateCheck: /* @__PURE__ */ flag(false),
  slowWarning: /* @__PURE__ */ key<number | false>({
    default: 4000,
    check(value, path, problems) {
      if (value !== false && !(typeof value === "number" && Number.isFinite(value) && value > 0))
        problems.push(`${path} must be a positive number of milliseconds or false (got ${show(value)})`)
    },
  }),
  inspect: /* @__PURE__ */ flag(false),
  mcp: /* @__PURE__ */ flag(true),
  handlers: /* @__PURE__ */ key<DevServerHandler[]>({
    default: [],
    check: (value, path, problems) => devHandlersProblems(value, path, problems),
  }),
  warmup: /* @__PURE__ */ key<string[]>({
    default: [],
    check(value, path, problems) {
      if (!(Array.isArray(value) && value.every((entry) => typeof entry === "string")))
        return void problems.push(`${path} must be an array of paths (got ${showJson(value)})`)
      for (const entry of value)
        if (!entry.startsWith("/") || entry.startsWith("//"))
          problems.push(`${path} entry ${show(entry)} must start with "/"`)
    },
  }),
  watch: /* @__PURE__ */ key<{ poll?: number | false }, { poll: number | false }>({
    default: { poll: false },
    check(value, path, problems) {
      const poll = isObject(value) ? value.poll : undefined
      if (poll !== undefined && poll !== false && !(typeof poll === "number" && Number.isInteger(poll) && poll >= 50))
        problems.push(`${path}.poll must be an integer of at least 50 milliseconds or false (got ${show(poll)})`)
    },
  }),
} as const

const PRERENDER_FORMATS = ["directory", "file", "preserve"] as const

const PRERENDER_CONFLICTS = ["error", "warn", "ignore"] as const

const PRERENDER_REPORTS = ["fail", "warn", "ignore"] as const

function quotedOneOf<const V extends readonly string[]>(
  values: V,
  fallback: V[number],
): ConfigKey<V[number], V[number], false> {
  return key<V[number]>({
    default: fallback,
    check(value, path, problems) {
      if (!isOneOf(values, value)) problems.push(`${path} must be one of ${quoted(values)} (got ${show(value)})`)
    },
  })
}

/** The `prerender` section. */
export const PRERENDER_CONFIG = {
  /** Paths to prerender, or a function of the page paths without params (sorted) that returns them; under `ssr: false` a listed path renders in full. */
  routes: /* @__PURE__ */ key<string[] | ((context: { staticPaths: string[] }) => string[] | Promise<string[]>)>({
    optional: true,
    check(value, path, problems) {
      if (typeof value === "function") return
      if (!Array.isArray(value))
        return void problems.push(
          `${path} must be an array of paths starting with "/" or a function returning one (got ${show(value)})`,
        )
      for (const route of value)
        if (typeof route !== "string" || !route.startsWith("/"))
          problems.push(`${path} entries must be strings starting with "/" (got ${show(route)})`)
    },
  }),
  crawl: /* @__PURE__ */ flag(false),
  ignore: /* @__PURE__ */ key<Array<string | RegExp | ((path: string) => boolean)>>({
    default: [],
    check(value, path, problems) {
      if (!Array.isArray(value))
        return void problems.push(`${path} must be an array of strings, RegExps or functions (got ${show(value)})`)
      for (const entry of value)
        if (typeof entry !== "string" && typeof entry !== "function" && !(entry instanceof RegExp))
          problems.push(`${path} entries must be strings, RegExps or functions (got ${show(entry)})`)
    },
  }),
  failOnError: /* @__PURE__ */ flag(true),
  concurrency: /* @__PURE__ */ key<number>({
    default: 8,
    check(value, path, problems) {
      if (!(isInteger(value) && value > 0)) problems.push(`${path} must be a positive integer (got ${show(value)})`)
    },
  }),
  /** Bun workers that render pages from the one queue the main thread keeps, `prerender.concurrency` each; `"auto"` is every core but one; default `1`, in process. */
  workers: /* @__PURE__ */ key<number | "auto">({
    default: 1,
    check(value, path, problems) {
      if (value !== "auto" && !(isInteger(value) && value > 0))
        problems.push(`${path} must be a positive integer or "auto" (got ${show(value)})`)
    },
  }),
  /** What the prerender does when two routes yield one path; default `"warn"`. */
  conflict: /* @__PURE__ */ quotedOneOf(PRERENDER_CONFLICTS, "warn"),
  /** Where a page's HTML is written: `"directory"` (`about/index.html`, default), `"file"` (`about.html`), or `"preserve"` (as the page file is named). */
  format: /* @__PURE__ */ key<(typeof PRERENDER_FORMATS)[number]>({
    default: "directory",
    check(value, path, problems, config) {
      if (!isOneOf(PRERENDER_FORMATS, value))
        problems.push(`${path} must be ${list(PRERENDER_FORMATS)} (got ${show(value)})`)
      else if (value === "file" && valueAt(config, "app.trailingSlash") === "always")
        problems.push(`${path} "file" cannot be used with app.trailingSlash "always"`)
    },
  }),
  /** Server presets seed every page without params whose chain has no `load`; default `false`. */
  staticPages: /* @__PURE__ */ flag(false),
  /** A crawled link `/page#x` to a written page with no element `id="x"` or `<a name="x">`; default `"warn"`. */
  onMissingId: /* @__PURE__ */ quotedOneOf(PRERENDER_REPORTS, "warn"),
  /** Page routes marked for prerender that no written path matched; default `"warn"`. `"fail"` throws whatever `failOnError` says. */
  onUnseenRoutes: /* @__PURE__ */ quotedOneOf(PRERENDER_REPORTS, "warn"),
  /** Within one prerender run, `GET` handler calls and `useFetch` `GET`s with a derived key run once; default `true`. */
  sharedData: /* @__PURE__ */ flag(true),
  /** The `<status>.html` files the static preset writes; `true` is `[404]`, `false` none; default `[404]`. */
  errorPages: /* @__PURE__ */ key<boolean | number[]>({
    default: [404],
    check(value, path, problems) {
      if (typeof value === "boolean") return
      if (!Array.isArray(value))
        return void problems.push(`${path} must be a boolean or an array of status codes (got ${show(value)})`)
      for (const status of value)
        if (!Number.isInteger(status))
          problems.push(`${path} entries must be integer status codes (got ${show(status)})`)
    },
  }),
  /** Keep each written path in `.hamur/cache/prerender/` and copy it instead of rendering while its `cacheKey` and the bundle are unchanged; default `false`. */
  cache: /* @__PURE__ */ flag(false),
  /** The key of a path; `undefined` never reuses. An `entries` item's own `cacheKey` wins. */
  cacheKey: /* @__PURE__ */ key<
    (route: { path: string; params: Record<string, string | string[] | undefined> }) => string | undefined
  >({
    optional: true,
    check(value, path, problems) {
      if (typeof value !== "function")
        problems.push(
          `${path} must be a function of { path, params } returning a string or undefined (got ${show(value)})`,
        )
    },
  }),
} as const

const ISLAND_LIBRARIES = ["react", "preact", "vue", "svelte", "solid", "angular", "html"]

/** The `experimental` section; a key comes in with its first reader. */
export const EXPERIMENTAL_CONFIG = {
  webmcp: /* @__PURE__ */ flag(false),
  offlineRetry: /* @__PURE__ */ flag(false),
  svelteAsync: /* @__PURE__ */ flag(false),
  reactCompiler: /* @__PURE__ */ flag(false),
  islands: /* @__PURE__ */ key<boolean>({
    default: false,
    check(value, path, problems) {
      if (isObject(value) && "libraries" in value)
        problems.push(
          `${path}.libraries moved to experimental.islandLibraries, and the islands of each library to app/islands/<library>/`,
        )
      else if (typeof value !== "boolean") problems.push(`${path} must be a boolean (got ${show(value)})`)
    },
  }),
  islandLibraries: /* @__PURE__ */ key<IslandLibraryName[]>({
    default: [],
    check(value, path, problems, config) {
      if (!Array.isArray(value) || value.some((name) => typeof name !== "string"))
        return void problems.push(`${path} must be an array of library names (got ${show(value)})`)
      const seen = new Set<string>()
      for (const name of value as string[]) {
        if (!ISLAND_LIBRARIES.includes(name))
          problems.push(`${path} lists ${show(name)}; use ${ISLAND_LIBRARIES.join(", ")}`)
        else if (seen.has(name)) problems.push(`${path} lists ${name} twice`)
        else if (name === config.framework)
          problems.push(
            `${path} lists ${name}, which is the framework; its islands are the files of app/islands/ outside the library folders`,
          )
        seen.add(name)
      }
    },
  }),
  runtimeBaseURL: /* @__PURE__ */ flag(false),
  mcp: /* @__PURE__ */ flag(false),
} as const

/** The `react` section. */
export const REACT_CONFIG = {
  strictMode: /* @__PURE__ */ flag(true),
  identifierPrefix: /* @__PURE__ */ key<string>({
    optional: true,
    check(value, path, problems) {
      if (typeof value !== "string") problems.push(`${path} must be a string (got ${show(value)})`)
    },
  }),
} as const

export const OPENAPI_NAME = /^[a-z][a-z0-9-]*$/
const URL_SCHEME = /^[a-z][a-z\d+.-]+:/i

/** The `typescript` section. */
export const TYPESCRIPT_CONFIG = {
  strict: /* @__PURE__ */ flag(true),
  typedPaths: /* @__PURE__ */ flag(true),
  tsConfig: /* @__PURE__ */ key<Record<string, unknown>>({
    optional: true,
    check(value, path, problems) {
      if (!isObject(value)) problems.push(`${path} must be an object (got ${show(value)})`)
    },
  }),
  /** Each entry has a lower-case name, a file path or `https:` URL as `source` and an absolute `http(s)` `baseURL`. */
  openapi: /* @__PURE__ */ key<Record<string, OpenApiSource>>({
    default: {},
    check(value, path, problems) {
      if (!isObject(value)) return void problems.push(`${path} must be an object (got ${show(value)})`)
      for (const [name, entry] of Object.entries(value)) {
        if (!OPENAPI_NAME.test(name)) {
          problems.push(`${path} name ${JSON.stringify(name)} must be lower-case letters, digits and "-"`)
          continue
        }
        const at = `${path}.${name}`
        if (!isObject(entry)) {
          problems.push(`${at} must be an object with source and baseURL (got ${show(entry)})`)
          continue
        }
        for (const option of Object.keys(entry))
          if (!["source", "baseURL"].includes(option)) problems.push(`${at}.${option} is not an option`)
        const { source, baseURL } = entry
        if (typeof source !== "string" || !source || (URL_SCHEME.test(source) && !source.startsWith("https://")))
          problems.push(`${at}.source must be a file path or an https: URL`)
        if (!isHttpUrl(baseURL)) problems.push(`${at}.baseURL must be an absolute http(s) URL`)
      }
    },
  }),
} as const

/** The `serviceWorker` section. */
export const SERVICE_WORKER_CONFIG = {
  register: /* @__PURE__ */ flag(true),
  dev: /* @__PURE__ */ flag(false),
  generate: /* @__PURE__ */ key<false | "precache" | "unregister">({
    default: false,
    check(value, path, problems) {
      if (value !== false && value !== "precache" && value !== "unregister")
        problems.push(`${path} must be false, "precache" or "unregister" (got ${show(value)})`)
    },
  }),
} as const

/** The `skewProtection` section. */
export const SKEW_PROTECTION_CONFIG = {
  /** An integer from 0 to 10; above 0 needs an `app.buildAssetsDir` that is not the root. */
  keep: /* @__PURE__ */ key<number>({
    default: 0,
    check(value, path, problems, config) {
      const assetsDir = valueAt(config, "app.buildAssetsDir")
      if (!(isInteger(value) && value >= 0 && value <= 10))
        problems.push(`${path} must be an integer from 0 to 10 (got ${show(value)})`)
      else if (
        typeof value === "number" &&
        value > 0 &&
        typeof assetsDir === "string" &&
        assetsDir.replace(/^\/+|\/+$/g, "") === ""
      )
        problems.push(`${path} needs an app.buildAssetsDir below the root, such as "/_hamur/" (got ${show(assetsDir)})`)
    },
  }),
} as const

/** The `debug` section, which the config file may also set to a boolean. */
export const DEBUG_CONFIG = {
  hooks: /* @__PURE__ */ flag(false),
  templates: /* @__PURE__ */ flag(false),
  modules: /* @__PURE__ */ flag(false),
} as const

/** The `node` section. */
export const NODE_CONFIG = {
  /** Ms a request may take to arrive whole; 0 = no timeout. Default 300000. */
  requestTimeout: /* @__PURE__ */ msKey(),
  /** Ms the request headers may take to arrive; not above `requestTimeout`. Default 66000. */
  headersTimeout: /* @__PURE__ */ msKey(),
  /** Open connections accepted at once. Default no cap. */
  maxConnections: /* @__PURE__ */ key<number>({
    optional: true,
    check(value, path, problems) {
      if (!(isInteger(value) && value > 0)) problems.push(`${path} must be a positive integer (got ${show(value)})`)
    },
  }),
  /** Workers forked with `node:cluster`, sharing the port; `"auto"` is `os.availableParallelism()`. Env `HAMUR_CLUSTER_WORKERS` wins. Default unset: one process. */
  cluster: /* @__PURE__ */ key<number | "auto">({
    optional: true,
    check(value, path, problems) {
      if (value !== "auto" && !(isInteger(value) && value > 0))
        problems.push(`${path} must be a positive integer or "auto" (got ${show(value)})`)
    },
  }),
} as const

function msKey(): ConfigKey<number, number, true> {
  return key<number>({
    optional: true,
    check(value, path, problems) {
      if (!(isInteger(value) && value >= 0))
        problems.push(`${path} must be a non-negative integer in ms (got ${show(value)})`)
    },
  })
}

function optionalDefaultFlag(fallback: boolean): ConfigKey<boolean, boolean, true> {
  return key<boolean>({
    default: fallback,
    optional: true,
    check: (value, path, problems) => checkBoolean(path, value, problems),
  })
}

/** The `vercel` section. */
export const VERCEL_CONFIG = {
  functions: /* @__PURE__ */ key<VercelFunctionsConfig>({ default: {} }),
  config: /* @__PURE__ */ key<VercelPlatformConfig>({ default: {} }),
  runtime: /* @__PURE__ */ key<VercelRuntime>({ default: "node" }),
} as const

/** The `netlify` section. */
export const NETLIFY_CONFIG = {
  functions: /* @__PURE__ */ key<NetlifyFunctionsConfig>({ default: {} }),
  config: /* @__PURE__ */ key<NetlifyPlatformConfig>({ default: {} }),
  edge: /* @__PURE__ */ key<boolean>({ optional: true }),
} as const

/** The `cloudflare` section. */
export const CLOUDFLARE_CONFIG = {
  /** The wrangler environment whose `env.<name>` block the build copies into the top level of `.output/wrangler.json`. */
  env: /* @__PURE__ */ key<string>({
    optional: true,
    check(value, path, problems) {
      if (!(typeof value === "string" && value !== ""))
        problems.push(`${path} must be a non-empty string (got ${show(value)})`)
    },
  }),
  /** Where sockets run: `"durable"` (default) in the generated `HamurWebSocket` Durable Object, bound as `HAMUR_WS`; `"worker"` in the isolate that took the upgrade. */
  websocket: /* @__PURE__ */ key<"durable" | "worker">({
    default: "durable",
    optional: true,
    check(value, path, problems) {
      if (value !== "durable" && value !== "worker")
        problems.push(`${path} must be "durable" or "worker" (got ${show(value)})`)
    },
  }),
  /** `hamur dev` gives events the bindings of the app's wrangler config through the app's own `wrangler`; default `true`. */
  devBindings: /* @__PURE__ */ optionalDefaultFlag(true),
  /** `true` writes `observability: { enabled: true }` into `.output/wrangler.json` (Workers Logs and traces) unless the app's wrangler config sets `observability`; default `false`. Not written for `cloudflare-pages`. */
  observability: /* @__PURE__ */ optionalDefaultFlag(false),
  /** `assets.run_worker_first` patterns added to the computed ones, in Cloudflare's syntax (`*` matches `/`, a `!` prefix excludes); `true` sends every request to the worker. */
  runWorkerFirst: /* @__PURE__ */ key<string[] | true>({
    optional: true,
    check(value, path, problems) {
      if (
        value !== true &&
        !(Array.isArray(value) && value.every((item) => typeof item === "string" && /^!?\//.test(item)))
      ) {
        problems.push(`${path} must be true or an array of patterns that start with "/" or "!/" (got ${show(value)})`)
      }
    },
  }),
  /** The id of a D1 database, R2 bucket (its name) or KV namespace a Hamur module or storage mount binds, by binding name; env `HAMUR_CF_<NAME>_ID` is the fallback. */
  bindings: /* @__PURE__ */ key<Record<string, { id?: string }>>({
    optional: true,
    check(value, path, problems) {
      if (!isObject(value)) return void problems.push(`${path} must be an object of bindings (got ${show(value)})`)
      for (const [name, binding] of Object.entries(value)) {
        if (!isObject(binding)) problems.push(`${path}.${name} must be an object (got ${show(binding)})`)
        else if (binding.id !== undefined && !(typeof binding.id === "string" && binding.id !== ""))
          problems.push(`${path}.${name}.id must be a non-empty string (got ${show(binding.id)})`)
      }
    },
  }),
} as const

/** The `cloudflarePages` section. */
export const CLOUDFLARE_PAGES_CONFIG = {
  /** Replaces the computed `include` or `exclude` list of `_routes.json`. */
  routes: /* @__PURE__ */ key<{ include?: string[]; exclude?: string[] }>({
    optional: true,
    check(value, path, problems) {
      if (!isObject(value)) return void problems.push(`${path} must be an object (got ${show(value)})`)
      for (const side of ["include", "exclude"]) {
        const list = value[side]
        if (
          list !== undefined &&
          !(Array.isArray(list) && list.every((item) => typeof item === "string" && item.startsWith("/")))
        ) {
          problems.push(`${path}.${side} must be an array of paths that start with "/" (got ${show(list)})`)
        }
      }
    },
  }),
} as const

/** `Bun.Build.CompileTarget` of bun-types 1.4.4 (`bun.d.ts` 3170): SIMD, then libc (linux only); windows has the SIMD forms for x64 only. */
const COMPILE_TARGET =
  /^bun-(?:(?:darwin|linux)-(?:x64|arm64|aarch64)(?:-(?:baseline|modern))?|linux-(?:x64|arm64|aarch64)(?:-(?:baseline|modern))?-(?:glibc|musl)|windows-(?:x64|arm64|aarch64)|windows-x64-(?:baseline|modern))$/

/** The `bunCompile` section. */
export const BUN_COMPILE_CONFIG = {
  /** The `bun-compile` preset's `Bun.build` target; the host's when unset. */
  target: /* @__PURE__ */ key<Bun.Build.CompileTarget>({
    optional: true,
    check(value, path, problems) {
      if (!(typeof value === "string" && COMPILE_TARGET.test(value)))
        problems.push(`${path} ${show(value)} is not a Bun compile target`)
    },
  }),
  /** The name of the executable below `.output/` (`app`, plus `.exe` for a Windows target). */
  name: /* @__PURE__ */ key<string>({
    default: "app",
    optional: true,
    check(value, path, problems) {
      if (!(typeof value === "string" && /^[^/\\\0]+$/.test(value) && value !== "." && value !== ".."))
        problems.push(`${path} must be a file name without "/" or "\\" (got ${show(value)})`)
    },
  }),
} as const

/** The `awsLambda` section. */
export const AWS_LAMBDA_CONFIG = {
  /** `true` exports the handler through `awslambda.streamifyResponse`. */
  streaming: /* @__PURE__ */ optionalDefaultFlag(false),
} as const

/** The `gitlabPages` section. */
export const GITLAB_PAGES_CONFIG = {
  /** `true` also copies the `gitlab-pages` output to `<rootDir>/public/`, where GitLab Pages reads its artifact. */
  publicDir: /* @__PURE__ */ optionalDefaultFlag(false),
} as const

/** The `firebase` section. */
export const FIREBASE_CONFIG = {
  /** Merged into `runConfig` of `.apphosting/bundle.yaml` after `runCommand`. */
  appHosting: /* @__PURE__ */ key<{
    cpu?: number
    memoryMiB?: number
    concurrency?: number
    maxInstances?: number
    minInstances?: number
    [key: string]: unknown
  }>({
    optional: true,
    check(value, path, problems) {
      if (!isObject(value)) return void problems.push(`${path} must be an object (got ${show(value)})`)
      if ("runCommand" in value) problems.push(`${path}.runCommand is not an option: the build writes it`)
      for (const name of Object.keys(value))
        if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name))
          problems.push(`${path}.${name} is not a key name (letters, digits and _)`)
    },
  }),
} as const

const QUEUE_NAME = /^[a-z0-9][a-z0-9_-]*$/
const BINDING_NAME = /^[A-Za-z_][A-Za-z0-9_]*$/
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

/** The `tasks` section. */
export const TASKS_CONFIG = {
  /** The task queue of `enqueue` on cloudflare (`binding` the producer, default `TASKS_QUEUE`) and vercel (`name` the topic); `{ driver: "db" }` on bun and node. */
  queue: /* @__PURE__ */ key<PlatformTaskQueue | DbTaskQueue>({
    optional: true,
    check(value, path, problems) {
      if (!isObject(value))
        return void problems.push(`${path} must be an object { name, binding? } (got ${show(value)})`)
      if (value.driver !== undefined) return void validateDbQueue(value, problems)
      for (const name of Object.keys(value))
        if (name !== "name" && name !== "binding") problems.push(`${path}.${name} is not an option`)
      if (!(typeof value.name === "string" && QUEUE_NAME.test(value.name) && value.name.length <= 63))
        problems.push(`${path}.name must be a queue name of a-z, 0-9, _ and - (got ${show(value.name)})`)
      if (value.binding !== undefined && !(typeof value.binding === "string" && BINDING_NAME.test(value.binding)))
        problems.push(`${path}.binding must be a binding name of A-Z, a-z, 0-9 and _ (got ${show(value.binding)})`)
    },
  }),
  /** Off by default; the token is never a literal in the config file. */
  http: /* @__PURE__ */ key<{ token: EnvRef<string> }>({
    optional: true,
    check(value, path, problems) {
      const token = isObject(value) ? value.token : undefined
      if (isObject(value))
        for (const name of Object.keys(value)) if (name !== "token") problems.push(`${path}.${name} is not an option`)
      if (!isEnvRef(token) && !isRemovedSecret(token))
        problems.push(`${path}.token must be env("NAME"); a token in the config file ends up in the repository`)
    },
  }),
  /** Run once, in order, after the server plugins (default `[]`). */
  runOnStart: /* @__PURE__ */ key<TaskName[], string[]>({
    default: [],
    check(value, path, problems) {
      if (!(Array.isArray(value) && value.every((name) => typeof name === "string")))
        problems.push(`${path} must be a list of task names (got ${show(value)})`)
    },
  }),
} as const

const isFolder = (value: unknown): boolean => typeof value === "string" && value.trim() !== ""

function folderKey(fallback: string): ConfigKey<string, string, false> {
  return key<string>({
    default: fallback,
    check(value, path, problems) {
      if (!isFolder(value)) problems.push(`${path} must be a folder name (got ${show(value)})`)
    },
  })
}

/** The `dir` section, folder names relative to `srcDir`. */
export const DIR_CONFIG = {
  pages: /* @__PURE__ */ key<string | string[], string[]>({
    default: "pages",
    check(value, path, problems) {
      if (!(isFolder(value) || (Array.isArray(value) && value.length > 0 && value.every(isFolder))))
        problems.push(`${path} must be a folder name or a non-empty array of folder names (got ${show(value)})`)
      else if (Array.isArray(value)) {
        const twice = value.find((entry, index) => value.indexOf(entry) !== index)
        if (twice !== undefined) problems.push(`${path} lists ${JSON.stringify(twice)} twice`)
      }
    },
  }),
  layouts: /* @__PURE__ */ folderKey("layouts"),
  middleware: /* @__PURE__ */ folderKey("middleware"),
} as const

const TENANT_KEYS = ["hosts", "url", "name", "indexable"]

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

const nonEmptyString: Check = (value, path, problems) => {
  if (!(typeof value === "string" && value !== ""))
    problems.push(`${path} must be a non-empty string (got ${show(value)})`)
}

const booleanCheck: Check = (value, path, problems) => checkBoolean(path, value, problems)

/** The `site` section. */
export const SITE_CONFIG = {
  url: /* @__PURE__ */ key<SiteInput["url"], SiteBase["url"]>({
    optional: true,
    check(value, path, problems) {
      if (siteOrigin(value) === undefined)
        problems.push(
          `${path} ${show(value)} must be an origin such as "https://example.com" (app.baseURL adds the path)`,
        )
    },
  }),
  name: /* @__PURE__ */ key<SiteInput["name"], SiteBase["name"]>({ optional: true, check: nonEmptyString }),
  description: /* @__PURE__ */ key<SiteInput["description"], SiteBase["description"]>({
    optional: true,
    check: nonEmptyString,
  }),
  env: /* @__PURE__ */ key<SiteInput["env"], SiteBase["env"]>({ check: nonEmptyString }),
  indexable: /* @__PURE__ */ key<SiteInput["indexable"], SiteBase["indexable"]>({
    optional: true,
    check: booleanCheck,
  }),
  headDefaults: /* @__PURE__ */ key<SiteInput["headDefaults"], SiteBase["headDefaults"]>({ check: booleanCheck }),
  canonicalQuery: /* @__PURE__ */ key<SiteInput["canonicalQuery"], SiteBase["canonicalQuery"]>({
    check(value, path, problems) {
      if (!(Array.isArray(value) && value.every((name) => typeof name === "string" && name !== "")))
        problems.push(`${path} must be an array of query parameter names (got ${show(value)})`)
    },
  }),
  tenants: /* @__PURE__ */ key<SiteInput["tenants"], SiteBase["tenants"]>({
    optional: true,
    check: (value, _path, problems) => void problems.push(...tenantProblems(value)),
  }),
} as const

/** The `future` section, one boolean per default the next major changes; a flag comes in with its first reader. */
export const FUTURE_CONFIG = {} as const

function markdownKey<K extends keyof MarkdownOptions>(
  check?: Check,
): ConfigKey<MarkdownOptions[K], MarkdownOptions[K], true> {
  return key<MarkdownOptions[K]>({ optional: true, check })
}

/** The `markdown` section. */
export const MARKDOWN_CONFIG = {
  html: /* @__PURE__ */ markdownKey<"html">(booleanCheck),
  hardSoftBreaks: /* @__PURE__ */ markdownKey<"hardSoftBreaks">(booleanCheck),
  underline: /* @__PURE__ */ markdownKey<"underline">(booleanCheck),
  latexMath: /* @__PURE__ */ markdownKey<"latexMath">(booleanCheck),
  wikiLinks: /* @__PURE__ */ markdownKey<"wikiLinks">(booleanCheck),
  contentHeading: /* @__PURE__ */ markdownKey<"contentHeading">(booleanCheck),
  autolinks: /* @__PURE__ */ markdownKey<"autolinks">(
    (value, path, problems) => void switchObject(path, value, ["url", "www", "email"], problems),
  ),
  headingLinks: /* @__PURE__ */ markdownKey<"headingLinks">((value, path, problems) => {
    if (value !== false && value !== "prepend" && value !== "wrap")
      problems.push(`${path} must be false, "prepend" or "wrap" (got ${show(value)})`)
  }),
  headingLinkDepth: /* @__PURE__ */ markdownKey<"headingLinkDepth">((value, path, problems) => {
    if (!(Array.isArray(value) && value.every((n) => isInteger(n) && n >= 1 && n <= 6)))
      problems.push(`${path} must be an array of heading depths from 1 to 6 (got ${show(value)})`)
  }),
  wordsPerMinute: /* @__PURE__ */ markdownKey<"wordsPerMinute">((value, path, problems) => {
    if (!(typeof value === "number" && Number.isFinite(value) && value > 0))
      problems.push(`${path} must be a positive number (got ${show(value)})`)
  }),
  externalLinks: /* @__PURE__ */ markdownKey<"externalLinks">((value, path, problems) => {
    if (value === false) return
    if (!isObject(value)) return void problems.push(`${path} must be false or { target?, rel? } (got ${show(value)})`)
    if (value.target !== undefined && typeof value.target !== "string")
      problems.push(`${path}.target must be a string (got ${show(value.target)})`)
    if (value.rel !== undefined && !(Array.isArray(value.rel) && value.rel.every((item) => typeof item === "string")))
      problems.push(`${path}.rel must be an array of strings (got ${show(value.rel)})`)
  }),
  remarkPlugins: /* @__PURE__ */ markdownKey<"remarkPlugins">(),
  rehypePlugins: /* @__PURE__ */ markdownKey<"rehypePlugins">(),
  highlight: /* @__PURE__ */ markdownKey<"highlight">(),
  toc: /* @__PURE__ */ markdownKey<"toc">(),
} as const

/** The top-level keys that are not a section. */
export const TOP_LEVEL_CONFIG = {
  rootDir: /* @__PURE__ */ key<string>({}),
  srcDir: /* @__PURE__ */ key<string>({}),
  serverDir: /* @__PURE__ */ key<string>({}),
  publicDir: /* @__PURE__ */ key<string>({}),
  /** More public directories, each an `addPublicAssets` call made for the app; `dir` is from `rootDir`, `maxAge` seconds make the files immutable. */
  publicAssets: /* @__PURE__ */ key<Array<{ dir: string; baseURL?: string; maxAge?: number }>>({
    default: [],
    check(value, path, problems) {
      if (!(
        Array.isArray(value) &&
        value.every(
          (entry) =>
            isObject(entry) &&
            typeof entry.dir === "string" &&
            Object.keys(entry).every((name) => name === "dir" || name === "baseURL" || name === "maxAge"),
        )
      ))
        problems.push(`${path} must be an array of { dir, baseURL?, maxAge? }`)
    },
  }),
  buildDir: /* @__PURE__ */ key<string>({}),
  outputDir: /* @__PURE__ */ key<string>({}),
  /** The cache directory, `<cacheDir>/build/` for the build cache and `<cacheDir>/<name>/` for a module; default `node_modules/.cache/hamur`. */
  cacheDir: /* @__PURE__ */ key<string>({ check: nonEmptyString }),
  /** `false` makes the app a SPA; `"data-only"` renders layouts and runs the loads on the server, the pages in the browser. */
  ssr: /* @__PURE__ */ key<boolean | "data-only">({
    default: true,
    check(value, path, problems) {
      if (typeof value !== "boolean" && value !== "data-only")
        problems.push(`${path} must be true, false or "data-only" (got ${show(value)})`)
    },
  }),
  /** A `.json` or `.csv` file of exact-path redirects, a path from `rootDir`, answered before every route rule. */
  redirects: /* @__PURE__ */ key<string>({
    optional: true,
    check(value, path, problems) {
      if (!(typeof value === "string" && /\.(?:json|csv)$/.test(value)))
        problems.push(`${path} must name a .json or .csv file (got ${show(value)})`)
    },
  }),
  /** Globs from `rootDir` (`**`, `*`, `?`, `{a,b}`, `!` negation) that the scans and the dev watcher skip. */
  ignore: /* @__PURE__ */ key<string[]>({
    default: [],
    check(value, path, problems) {
      if (!Array.isArray(value) || value.some((entry) => typeof entry !== "string"))
        problems.push(`${path} must be an array of glob strings (got ${show(value)})`)
      else
        for (const entry of value)
          if (entry === "" || entry === "!") problems.push(`${path} entry ${show(entry)} is empty`)
    },
  }),
  /** The file-name prefix the scans skip; the reserved `_error`, `_not-found`, `_pending`, `_template` and `_meta` stay read. */
  ignorePrefix: /* @__PURE__ */ key<string>({ default: "_", check: nonEmptyString }),
  /** `false` makes `hamur agents` and the `hamur upgrade` step leave `AGENTS.md` as it is; default `true`. */
  agentRules: /* @__PURE__ */ flag(true),
  storage: /* @__PURE__ */ key<Record<string, StorageMount>>({ default: {} }),
  /** Mounts that replace the named `storage` mounts under `hamur dev` and in the prerender. */
  devStorage: /* @__PURE__ */ key<Record<string, StorageMount>>({ default: {} }),
  /** A cron expression (UTC) to a task name or a list of them, run in list order. */
  scheduledTasks: /* @__PURE__ */ key<Record<string, TaskName | TaskName[]>, Record<string, string | string[]>>({
    default: {},
  }),
  /** The app id, default `"hamur"`: the prefix of the payload script, the default `app.rootId`, the `window` globals, the `sessionStorage` keys, the history key fields and the chunk specifiers, so several apps share one page. */
  appId: /* @__PURE__ */ key<string>({
    default: "hamur",
    check(value, path, problems) {
      if (typeof value !== "string" || !APP_ID_PATTERN.test(value))
        problems.push(`${path} must be lower-case letters, digits and "-", starting with a letter (got ${show(value)})`)
    },
  }),
  /** The level of the build logger; `--log-level` and `HAMUR_LOG_LEVEL` win over it. The app's logger is `server.logLevel`. */
  logLevel: /* @__PURE__ */ key<LogLevel | "silent">({
    default: "info",
    check(value, path, problems) {
      if (!LOG_LEVELS.includes(value as string))
        problems.push(`${path} must be one of ${quoted(LOG_LEVELS)} (got ${show(value)})`)
    },
  }),
} as const

/** The problems of the top-level key `name` when `config` sets it. */
export function topLevelProblems(
  name: keyof typeof TOP_LEVEL_CONFIG,
  config: Readonly<Record<string, unknown>>,
  problems: string[],
): void {
  const value = config[name]
  if (value !== undefined) TOP_LEVEL_CONFIG[name].check?.(value, name, problems, config)
}

/** What a route rule row's check reads beside its value, passed where a config row gets the config. */
export type RuleScope = {
  /** The key of the rule, method included. */
  pattern: string
  /** The whole rule, for a check that reads a key beside its own. */
  rule: Readonly<Record<string, unknown>>
  /** The named groups of the entry's `when.has` values, which its targets take as params. */
  captures: readonly string[]
  /** The cache profile names a rule may use. */
  profiles: readonly string[]
  maxRequestBodySize: unknown
}

function ruleKey<In>(
  check?: (value: unknown, path: string, problems: string[], scope: RuleScope) => void,
): ConfigKey<In, In, true> {
  return key<In>({
    optional: true,
    check: check && ((value, path, problems, scope) => check(value, path, problems, scope as RuleScope)),
  })
}

const REDIRECT_STATUS = [301, 302, 303, 307, 308]

/** A `redirect`, `rewrite` or `proxy` target written with a host it does not spell out, and each `:name` it uses that neither the key nor a capture of the entry defines. */
function targetProblems(name: string, value: unknown, path: string, scope: RuleScope, problems: string[]): void {
  const to = typeof value === "string" ? value : isObject(value) && typeof value.to === "string" ? value.to : undefined
  if (to === undefined) return
  if (
    name !== "rewrite" &&
    /^(?:[A-Za-z][A-Za-z\d+.-]*:|[\\/]{2})/.test(to) &&
    /[/=]:[A-Za-z_]/.test(to) &&
    !/^(?:[A-Za-z][A-Za-z\d+.-]*:)?\/\/[^/\\?#:@*]/.test(to)
  )
    return void problems.push(
      `${path} target ${JSON.stringify(to)} must be scheme://host with the host written out, as in https://example.com/x`,
    )
  const defined = new Set([...patternParams(splitRuleKey(scope.pattern).pattern), ...scope.captures])
  for (const param of new Set(targetParams(to)))
    if (!defined.has(param)) problems.push(`${path} uses :${param}, which the key does not define`)
}

function unknownProfile(path: string, name: unknown, scope: RuleScope, problems: string[]): void {
  if (typeof name === "string" && !scope.profiles.includes(name))
    problems.push(`${path}: unknown profile ${JSON.stringify(name)}`)
}

function cacheRuleProblems(cache: Record<string, unknown>, path: string, scope: RuleScope, problems: string[]): void {
  if (cache.profile !== undefined) {
    if (typeof cache.profile !== "string")
      problems.push(`${path}.profile must be a profile name (got ${show(cache.profile)})`)
    else unknownProfile(`${path}.profile`, cache.profile, scope, problems)
  }
  const { maxResolveTime, staleIfError, maxEntrySize, statusHeader, base, allowQuery, allowCookies, varies, tags } =
    cache
  if (maxResolveTime !== undefined && !(typeof maxResolveTime === "number" && maxResolveTime >= 0))
    problems.push(`${path}.maxResolveTime must be a number of seconds, 0 or Infinity (got ${show(maxResolveTime)})`)
  if (
    staleIfError !== undefined &&
    !(typeof staleIfError === "number" && Number.isFinite(staleIfError) && staleIfError >= 0)
  )
    problems.push(`${path}.staleIfError must be a non-negative number of seconds (got ${show(staleIfError)})`)
  if (
    maxEntrySize !== undefined &&
    !(typeof maxEntrySize === "number" && Number.isSafeInteger(maxEntrySize) && maxEntrySize > 0)
  )
    problems.push(`${path}.maxEntrySize must be a positive integer of bytes (got ${show(maxEntrySize)})`)
  checkBoolean(`${path}.streamFill`, cache.streamFill, problems)
  if (
    statusHeader !== undefined &&
    typeof statusHeader !== "boolean" &&
    !(typeof statusHeader === "string" && HEADER_NAME.test(statusHeader))
  )
    problems.push(`${path}.statusHeader must be true, false or a header name (got ${show(statusHeader)})`)
  if (base !== undefined && !isCacheBase(base))
    problems.push(`${path}.base must be a mount name or a non-empty array of distinct mount names (got ${show(base)})`)
  if (allowQuery !== undefined && !isQueryAllowList(allowQuery))
    problems.push(`${path}.allowQuery must be true or an array of query names`)
  if (allowCookies !== undefined && !isCookieAllowList(allowCookies))
    problems.push(`${path}.allowCookies must be an array of cookie names`)
  else if (cookieVaryConflict(allowCookies, varies))
    problems.push(`${path}: allowCookies and varies: ["cookie"] cannot be set together`)
  if (tags !== undefined && !Array.isArray(tags))
    problems.push(`${path}.tags must be an array of tags (got ${show(tags)})`)
  else if (Array.isArray(tags)) {
    for (const tag of tags) {
      const problem = cacheTagProblem(tag, false)
      if (problem) problems.push(`${path}.tags: ${problem}`)
    }
  }
}

function basicAuthProblems(path: string, basicAuth: unknown, problems: string[]): void {
  const shape = `${path} must be false or { username: string, password: string | env("NAME"), realm?: string } (got ${show(basicAuth)})`
  if (!isObject(basicAuth)) return void problems.push(shape)
  const { username, password, realm } = basicAuth
  const valid = typeof username === "string" && username !== "" && isSecretOption(password)
  const keys = Object.keys(basicAuth).every((name) => ["username", "password", "realm"].includes(name))
  if (!valid || !keys) return void problems.push(shape)
  const problem = realm === undefined ? undefined : realmProblem(realm)
  if (problem) problems.push(`${path}.realm ${problem}`)
  if (username.includes(":")) problems.push(`${path}.username must not contain ":"`)
}

function rateLimitRuleProblems(path: string, rateLimit: unknown, problems: string[]): void {
  if (!isObject(rateLimit) || !Object.keys(rateLimit).every((name) => ["limit", "window", "key"].includes(name)))
    return void problems.push(
      `${path} must be false or { limit: number, window: number, key?: "ip" | "fingerprint" } (got ${show(rateLimit)})`,
    )
  for (const [field, problem] of rateLimitProblems(rateLimit))
    problems.push(`${path}.${field} ${problem} (got ${show(rateLimit[field])})`)
  if (rateLimit.key !== undefined && rateLimit.key !== "ip" && rateLimit.key !== "fingerprint")
    problems.push(`${path}.key must be "ip" or "fingerprint" (got ${show(rateLimit.key)})`)
}

/** The step's checks at load, each message under the rule's path. */
function ipRestrictionRuleProblems(path: string, ipRestriction: unknown, problems: string[]): void {
  if (!isObject(ipRestriction) || !Object.keys(ipRestriction).every((name) => name === "allow" || name === "deny"))
    return void problems.push(
      `${path} must be false or { allow?: string[], deny?: string[] } (got ${show(ipRestriction)})`,
    )
  try {
    ipRestrictionPlan(ipRestriction as IPRestrictionOptions)
  } catch (error) {
    problems.push(`${path.slice(0, -".ipRestriction".length)}.${(error as Error).message}`)
  }
}

/** A rule's `cors` passes the same checks as `handleCors`, at load instead of on each request. */
export function corsRuleProblems(path: string, cors: unknown): string[] {
  if (typeof cors === "boolean") return []
  if (!isObject(cors)) return [`${path} must be a boolean or CORS options (got ${show(cors)})`]
  if (typeof cors.origin === "function")
    return [`${path}.origin cannot be a function in a route rule; list origins or RegExps`]
  try {
    corsPlan(cors as CorsOptions)
    return []
  } catch (error) {
    return [`${path}: ${(error as Error).message.replace(/^handleCors: /, "")}`]
  }
}

const FUNCTION_KEYS = ["maxDuration", "memory", "regions", "runtime"]

/** The `function` rule is an object of `maxDuration`, `memory` and `regions`, at least one. */
function functionRuleProblems(path: string, value: unknown, problems: string[]): void {
  if (!isObject(value) || Array.isArray(value) || Object.keys(value).length === 0)
    return void problems.push(
      `${path} must be { maxDuration?: number | "max", memory?: number, regions?: string[], runtime?: "edge" } with at least one key (got ${show(value)})`,
    )
  for (const name of Object.keys(value))
    if (!FUNCTION_KEYS.includes(name))
      problems.push(`${path} has no key ${JSON.stringify(name)}; use maxDuration, memory, regions or runtime`)
  const { maxDuration, memory, regions, runtime } = value
  if (runtime !== undefined && runtime !== "edge")
    problems.push(`${path}.runtime must be "edge" (got ${show(runtime)})`)
  else if (runtime === "edge" && (maxDuration !== undefined || memory !== undefined))
    problems.push(
      `${path} with runtime "edge" takes regions only; the Edge runtime has no maxDuration or memory setting`,
    )
  if (maxDuration !== undefined && maxDuration !== "max" && !(isInteger(maxDuration) && maxDuration >= 1))
    problems.push(`${path}.maxDuration must be a positive integer of seconds or "max" (got ${show(maxDuration)})`)
  if (memory !== undefined && !(isInteger(memory) && memory >= 1))
    problems.push(`${path}.memory must be a positive integer of megabytes (got ${show(memory)})`)
  if (
    regions !== undefined &&
    !(
      Array.isArray(regions) &&
      regions.length > 0 &&
      regions.every((region) => typeof region === "string" && region !== "")
    )
  )
    problems.push(`${path}.regions must be a non-empty array of region names (got ${show(regions)})`)
}

/** The keys of a route rule; a module rule key comes from a module's `routeRuleKeys`. */
export const ROUTE_RULE_KEYS = {
  /** A string or `{ to, status? }`; `:name` and `**` in the target are filled from the matched path. */
  redirect: /* @__PURE__ */ ruleKey<string | { to: string; status?: number }>((value, path, problems, scope) => {
    targetProblems("redirect", value, path, scope, problems)
    if (isObject(value) && Object.hasOwn(value, "permanent"))
      return void problems.push(`${path} has no key "permanent"; write status: 308`)
    const valid =
      typeof value === "string" ||
      (isObject(value) &&
        typeof value.to === "string" &&
        (value.status === undefined || REDIRECT_STATUS.includes(value.status as number)))
    if (!valid)
      problems.push(
        `${path} must be a string or { to: string, status?: ${REDIRECT_STATUS.join(" | ")} } (got ${show(value)})`,
      )
  }),
  /** The app path these paths are answered for while the URL stays; `**` is what the pattern's `**` matched. */
  rewrite: /* @__PURE__ */ ruleKey<string>((value, path, problems, scope) => {
    targetProblems("rewrite", value, path, scope, problems)
    if (typeof value !== "string") problems.push(`${path} must be an app path string (got ${show(value)})`)
  }),
  proxy: /* @__PURE__ */ ruleKey<string>((value, path, problems, scope) =>
    targetProblems("proxy", value, path, scope, problems),
  ),
  /** A profile name reads as `{ profile }`. */
  cache: /* @__PURE__ */ ruleKey<RouteRuleCache | string | false>((value, path, problems, scope) => {
    if (isObject(value)) cacheRuleProblems(value, path, scope, problems)
    else unknownProfile(path, value, scope, problems)
  }),
  /** Seconds, `true`, or a profile name. */
  swr: /* @__PURE__ */ ruleKey<number | boolean | string>((value, path, problems, scope) =>
    unknownProfile(path, value, scope, problems),
  ),
  /** Seconds a cached page or `GET` route is fresh before it revalidates in the background; `true` until the next deploy or a revalidation; `false` lifts a broader `isr`. */
  isr: /* @__PURE__ */ ruleKey<number | true | false>((value, path, problems, { pattern, rule }) => {
    if (typeof value !== "boolean" && !(typeof value === "number" && Number.isFinite(value) && value > 0))
      return void problems.push(`${path} must be a positive number of seconds, true or false (got ${show(value)})`)
    if (value === false) return
    const { cache, swr } = rule
    const lifetime =
      swr !== undefined && swr !== false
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
  }),
  /** A string replaces the answer's header of that name; `false` sends none of that name. */
  headers: /* @__PURE__ */ ruleKey<Record<string, string | false>>(),
  noindex: /* @__PURE__ */ ruleKey<boolean>(),
  /** HTTP Basic auth for every path under the pattern, files included; `false` lifts a less specific rule. */
  basicAuth: /* @__PURE__ */ ruleKey<{ username: string; password: string | EnvRef<string>; realm?: string } | false>(
    (value, path, problems) => {
      if (value !== false) basicAuthProblems(path, value, problems)
    },
  ),
  /** A fixed window per client address, counted on the `ratelimit` mount after the CORS preflight; `false` lifts a less specific rule. */
  rateLimit: /* @__PURE__ */ ruleKey<{ limit: number; window: number; key?: "ip" | "fingerprint" } | false>(
    (value, path, problems) => {
      if (value !== false) rateLimitRuleProblems(path, value, problems)
    },
  ),
  /** CIDR deny and allow lists, before static files; 403 for an address refused or unreadable; `false` lifts a less specific rule. */
  ipRestriction: /* @__PURE__ */ ruleKey<{ allow?: string[]; deny?: string[] } | false>((value, path, problems) => {
    if (value !== false) ipRestrictionRuleProblems(path, value, problems)
  }),
  /** Bytes; the body limit of these paths in place of `server.maxBodySize`. */
  bodyLimit: /* @__PURE__ */ ruleKey<number>((value, path, problems, { pattern, maxRequestBodySize }) => {
    if (!(isInteger(value) && value >= 1))
      problems.push(`${path} must be an integer of bytes from 1 to server.maxRequestBodySize (got ${show(value)})`)
    else if (isInteger(value) && isInteger(maxRequestBodySize) && value > maxRequestBodySize)
      problems.push(
        `Route rule ${JSON.stringify(pattern)} bodyLimit ${value} is above server.maxRequestBodySize ${maxRequestBodySize}; the platform refuses the body first`,
      )
  }),
  /** Seconds before the handler's `ctx.signal` aborts and the answer is 504. */
  timeout: /* @__PURE__ */ ruleKey<number>((value, path, problems) => {
    if (!isTimeout(value))
      problems.push(`${path} must be a number of seconds above 0 and at most 86400 (got ${show(value)})`)
  }),
  cors: /* @__PURE__ */ ruleKey<boolean | CorsOptions>(
    (value, path, problems) => void problems.push(...corsRuleProblems(path, value)),
  ),
  /** Origins that may send a cross-site form-style request to these paths, added to `server.originCheck.allow` for them only. */
  originCheck: /* @__PURE__ */ ruleKey<{ allow: string[] }>((value, path, problems) => {
    if (!isObject(value) || !Array.isArray(value.allow) || Object.keys(value).some((name) => name !== "allow"))
      return void problems.push(`${path} must be { allow: string[] } (got ${show(value)})`)
    for (const entry of value.allow)
      if (!isOrigin(entry))
        problems.push(`${path}.allow entry ${show(entry)} must be an origin such as ${JSON.stringify(originOf(entry))}`)
  }),
  /** The layout of the matching pages when their `meta.layout` sets none. */
  appLayout: /* @__PURE__ */ ruleKey<string | false>((value, path, problems) => {
    if (value !== false && !(typeof value === "string" && value !== ""))
      problems.push(`${path} must be a layout name or false (got ${show(value)})`)
  }),
  /** The matching paths are left out of the speculation rules, and a page document the rule matches gets none. */
  speculation: /* @__PURE__ */ ruleKey<false>((value, path, problems) => {
    if (value !== false) problems.push(`${path} must be false (got ${show(value)})`)
  }),
  /** The matching pages stream their document, or are buffered with `false`; without it the adapter's default. */
  stream: /* @__PURE__ */ ruleKey<boolean>((value, path, problems) => checkBoolean(path, value, problems)),
  /** Rendered at build; `"shell"` stores a shell whose holes each request fills. */
  prerender: /* @__PURE__ */ ruleKey<boolean | "shell">((value, path, problems) => {
    if (typeof value !== "boolean" && value !== "shell")
      problems.push(`${path} must be true, false or "shell" (got ${show(value)})`)
  }),
  /** The prerender runs the matching pages on a guarded event and fails the build on a read of the request; `hamur dev` warns instead. */
  ensureStatic: /* @__PURE__ */ ruleKey<boolean>((value, path, problems) => checkBoolean(path, value, problems)),
  /** How the platform runs the function that answers these paths: a `.func` per distinct setting on vercel, a function file on netlify, ignored elsewhere. */
  function: /* @__PURE__ */ ruleKey<{
    maxDuration?: number | "max"
    memory?: number
    regions?: string[]
    runtime?: "edge"
  }>((value, path, problems) => functionRuleProblems(path, value, problems)),
  /** The matching pages are script-free: no import map, entry, preload or payload script, so their links are full loads. */
  scripts: /* @__PURE__ */ ruleKey<false>((value, path, problems) => {
    if (value !== false) problems.push(`${path} must be false (got ${show(value)})`)
  }),
  ssr: /* @__PURE__ */ ruleKey<boolean | "data-only">((value, path, problems) => {
    if (typeof value !== "boolean" && value !== "data-only")
      problems.push(`${path} must be true, false or "data-only" (got ${show(value)})`)
  }),
} as const
