import type { BunPlugin } from "bun"
import type { LinkDefaults } from "../app/link.ts"
import type { PageTransition } from "../app/transition.ts"
import { isViewTransitionType, type ViewTransitionOption } from "../app/view-transition-option.ts"
import { HTML_LIMITED_BOTS } from "../shared/bots.ts"
import { BUN_LOADER_EXTENSIONS } from "../shared/bun-loaders.ts"
import type { WebAppManifest } from "../shared/manifest.ts"
import { cdnURLError, cdnURLOf, originError } from "../shared/public-url.ts"
import { routeRulePatternProblem } from "../shared/route-rules.ts"
import { siteOrigin } from "../shared/site.ts"
import { TRAILING_SLASH } from "../shared/url.ts"
import { checkBoolean, isInteger, isObject, list, show } from "./checks.ts"
import type {
  ConfigHead,
  CssModulesConfig,
  CssModulesOptions,
  ImportProtectionConfig,
  SourcemapSides,
  SpeculationRules,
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

const isOneOf = (values: readonly string[], value: unknown): boolean => values.includes(value as string)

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
