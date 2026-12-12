import type { LinkDefaults } from "../app/link.ts"
import type { PageTransition } from "../app/transition.ts"
import { isViewTransitionType, type ViewTransitionOption } from "../app/view-transition-option.ts"
import { HTML_LIMITED_BOTS } from "../shared/bots.ts"
import type { WebAppManifest } from "../shared/manifest.ts"
import { cdnURLError, cdnURLOf, originError } from "../shared/public-url.ts"
import { siteOrigin } from "../shared/site.ts"
import { TRAILING_SLASH } from "../shared/url.ts"
import { checkBoolean, isInteger, isObject, list, show } from "./checks.ts"
import type { ConfigHead, SpeculationRules } from "./types.ts"

/** Called for a value that is not `undefined`; `path` is the key's full path, `config` the whole config being checked. */
type Check = (value: unknown, path: string, problems: string[], config: Readonly<Record<string, unknown>>) => void

/** One config key: its default and its check; `In` is what the config file takes, `Out` what the resolved config holds. */
export interface ConfigKey<In, Out = In, Optional extends boolean = boolean> {
  readonly default?: In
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

/** The defaults of a section, a fresh copy for each call. */
export function sectionDefaults<S extends Section>(section: S): ConfigInput<S> {
  const defaults: Record<string, unknown> = {}
  for (const [name, entry] of Object.entries(section))
    if (entry.default !== undefined) defaults[name] = clone(entry.default)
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
