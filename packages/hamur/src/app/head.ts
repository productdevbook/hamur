import { assetAttributes, cspNonce, isExecutedScriptType, linkTakesNonce, type AssetAttributes } from "../shared/csp.ts"
import {
  trustedAttribute,
  trustedScript,
  type TrustedHTML,
  type TrustedScript,
  type TrustedScriptURL,
} from "./trusted.ts"
import { logClient } from "./client-log.ts"
import type { AppContext } from "./app.ts"
import { providePart } from "./parts.ts"
import type { SiteConfig } from "../shared/site.ts"
import {
  escapeHtml,
  escapeInlineNoscript,
  escapeInlineScript,
  escapeInlineStyle,
  jsonForScript,
} from "../shared/escape.ts"
import { checkStandalone, functionSource } from "../shared/prehydrate.ts"
import { PAGE_SCRIPT } from "../shared/page-script.ts"
import type { PageScriptTag } from "./page-scripts.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3026 } from "../shared/diagnostics/client/HAMUR_E3026.ts"
import { HAMUR_E3027 } from "../shared/diagnostics/client/HAMUR_E3027.ts"
import { HAMUR_W3005 } from "../shared/diagnostics/client/HAMUR_W3005.ts"
import { HAMUR_W3006 } from "../shared/diagnostics/client/HAMUR_W3006.ts"
import { HAMUR_W3086 } from "../shared/diagnostics/client/HAMUR_W3086.ts"

type Attrs = Record<string, string>
// A tag list a function returns widens each tag with `?: undefined` for the attributes only its siblings set.
type TagAttrs = Record<string, string | undefined>

export type JsonLdThing = { "@context"?: string; "@type": string | string[]; "@id"?: string; [key: string]: unknown }
export type JsonLdGraph = { "@context"?: string; "@graph": JsonLdThing[] }

export type TagPosition = "head" | "bodyOpen" | "bodyClose"
export type TagPriority = "critical" | "high" | "low"
export type HeadLayer = "base" | "config" | "files" | "plugin" | "route" | "component"
type TagOptions = { key?: string; tagPriority?: TagPriority }
type BodyOk = TagOptions & { tagPosition?: TagPosition }
/** A script whose `innerHTML` is a function, written `(<source>)()` on the server and left to the server's tag in the browser. */
type FunctionScript = BodyOk & {
  innerHTML: () => void
  id?: string
  type?: string
  nonce?: string
  [data: `data-${string}`]: string
}

/** What `import script from "./x.ts?script"` gives: a `script` entry of `HeadInput` for the module built from the file. */
export type PageScript = {
  type: "module"
  src: string
  "data-hamur-script": ""
  /** Set by `build.sri` in a build. */
  integrity?: string
  /** `app.crossOrigin`, when it is set. */
  crossorigin?: "anonymous" | "use-credentials"
}

export interface HeadInput {
  title?: string
  titleTemplate?: string | ((title?: string) => string)
  templateParams?: Record<string, string | Record<string, string>>
  base?: { href?: string; target?: string }
  meta?: Array<TagAttrs & TagOptions>
  link?: Array<TagAttrs & BodyOk>
  script?: Array<(TagAttrs & BodyOk & { innerHTML?: string }) | FunctionScript>
  style?: Array<BodyOk & { innerHTML: string; media?: string }>
  noscript?: Array<BodyOk & { innerHTML: string }>
  jsonLd?: JsonLdThing | JsonLdGraph | Array<JsonLdThing | JsonLdGraph>
  htmlAttrs?: Attrs
  bodyAttrs?: Attrs
  /** Names of `htmlAttrs` and `bodyAttrs` the browser keeps as a pre-hydration script set them, until the entry gives a new value. */
  hydrationSafe?: string[]
}

export const HEAD_MARK = "data-hamur-head"
const HEAD_ATTRS_MARK = "data-hamur-head-attrs"

export interface HeadTag {
  tag: "meta" | "link" | "base" | "script" | "style" | "noscript"
  attrs: Record<string, unknown>
  innerHTML?: string
  position?: TagPosition
  priority?: TagPriority
  /** From a `server` entry; written `data-hamur-head="s"`, which `apply()` never removes. */
  server?: boolean
  /** The function a script's `innerHTML` was; `render()` writes its source, `apply()` leaves the tag out. */
  prehydrate?: () => void
}

export interface HeadRender {
  htmlAttrs: string
  head: string[]
  bodyOpen: string[]
  bodyClose: string[]
  bodyAttrs: string
}

export interface HeadEntry {
  patch(input: HeadInput): void
  dispose(): void
}

export interface HeadElement {
  tagName: string
  nonce?: string
  readonly isConnected?: boolean
  get textContent(): string | null
  set textContent(value: string | TrustedScript | null)
  getAttributeNames(): string[]
  getAttribute(name: string): string | null
  setAttribute(name: string, value: string | TrustedHTML | TrustedScript | TrustedScriptURL): void
  removeAttribute(name: string): void
  remove(): void
}

type HeadContainer = HeadElement & {
  append(child: HeadElement): void
  querySelectorAll(selector: string): ArrayLike<HeadElement>
}

export interface HeadDocument {
  title: string
  head: HeadContainer
  documentElement: HeadElement
  body: (HeadContainer & { prepend(child: HeadElement): void }) | null
  createElement(tagName: string): HeadElement
}

export interface HeadPushOptions {
  layer?: HeadLayer
  /** The entry's tags are written for the server render only and stay in the document after hydration. */
  server?: boolean
}

export interface Head {
  /** Entries resolve in layer order, then push order; the default layer is `"component"`. */
  push(input: HeadInput, options?: HeadPushOptions): HeadEntry
  render(): HeadRender
  /** Client mode only: brings the document in line with the stacked entries. */
  apply(): void
}

/** The head of `app`, for a module that reads no other part of it: an island page makes it with this module. */
export const headOf = (app: AppContext): Head => app.head

export interface CreateHeadOptions {
  document?: HeadDocument
  /** Server only: the request's CSP nonce, written on each script, style and nonce-checked link that has no `nonce` of its own; the client reads it from the `csp-nonce` meta. */
  nonce?: string
  /**
   * The `integrity` and `crossOrigin` of a URL that is one of the build's own files, `undefined` for any other; a
   * `script` with that `src` or a nonce-checked link with that `href` gets them unless it sets `integrity` itself.
   */
  subresource?: (url: string) => AssetAttributes | undefined
  /** The twitter card and absolute URL rules read `site`; `baseURL` is `app.baseURL`, the path under `site.url` a relative URL resolves against. */
  site?: SiteConfig
  baseURL?: string
  /** The page's route rule says `noindex`; the noindex alternates rule reads it when it is loaded. */
  noindex?: boolean
}

/** A rule that reads the final tags; the server and the full-app client register theirs with `addHeadRule`. */
export type HeadRule = (tags: HeadTag[], site: SiteConfig | undefined, noindex: boolean) => HeadTag[]

const headRules: HeadRule[] = []

export function addHeadRule(rule: HeadRule): void {
  headRules.push(rule)
}

const ATTR_NAME = /^[A-Za-z_:][-A-Za-z0-9_:.]*$/

/** A head attribute name outside `[A-Za-z_:][-A-Za-z0-9_:.]*` throws in dev and is dropped in production. */
function validName(name: string): boolean {
  if (ATTR_NAME.test(name)) return true
  if ((import.meta as { dev?: boolean }).dev) throw new DiagnosticError(HAMUR_E3026, { name: JSON.stringify(name) })
  return false
}

function attrText(
  attrs: Record<string, unknown> | undefined,
  owned?: string[],
  serverOnly?: ReadonlySet<string>,
): string {
  if (!attrs) return ""
  const out: string[] = []
  for (const [name, value] of Object.entries(attrs)) {
    if (
      value === undefined ||
      value === null ||
      value === false ||
      (owned && name.toLowerCase() === HEAD_ATTRS_MARK) ||
      !validName(name)
    )
      continue
    out.push(value === true ? name : `${name}="${escapeHtml(String(value))}"`)
    if (!serverOnly?.has(name)) owned?.push(name.toLowerCase())
  }
  if (owned?.length) out.push(`${HEAD_ATTRS_MARK}="${escapeHtml([...new Set(owned)].sort().join(","))}"`)
  return out.join(" ")
}

/** `attrText({ ...attrs, [HEAD_MARK]: mark })` for attrs without the mark, with no copy. */
function tagAttrText(attrs: Record<string, unknown>, mark: string): string {
  let out = ""
  for (const name of Object.keys(attrs)) {
    const value = attrs[name]
    if (value === undefined || value === null || value === false || !validName(name)) continue
    out += value === true ? `${name} ` : `${name}="${escapeHtml(String(value))}" `
  }
  return `${out}${mark}`
}

function metaKey(attrs: Attrs): string | undefined {
  if ("charset" in attrs) return "charset"
  for (const name of ["name", "property", "http-equiv"]) if (attrs[name] !== undefined) return `${name}:${attrs[name]}`
  return undefined
}

const ARRAYABLE_PREFIXES = new Set([
  "og",
  "article",
  "book",
  "profile",
  "author",
  "theme-color",
  "google-site-verification",
])

const STRUCTURED_PROPERTY = /^(og:(?:image|video|audio)|twitter:image)(?::.+)?$/

/** The root a structured property (`og:image:width`) belongs to, which is also its own name for the root tag. */
function structuredRoot(value: string): string | undefined {
  return STRUCTURED_PROPERTY.exec(value)?.[1]
}

function arrayableMetaKey(attrs: Attrs): string | undefined {
  const field = attrs.name !== undefined ? "name" : attrs.property !== undefined ? "property" : undefined
  if (!field) return undefined
  const value = attrs[field]!
  const root = structuredRoot(value)
  if (root === undefined && !ARRAYABLE_PREFIXES.has(value.split(":")[0]!)) return undefined
  return `${field}:${root ?? value}`
}

const ignoredStructured = new Set<string>()

function ignoreStructured(name: string, root: string): void {
  if (!(import.meta as { dev?: boolean }).dev || ignoredStructured.has(name)) return
  ignoredStructured.add(name)
  logClient("warn", `[hamur] ${diagnostic(HAMUR_W3005, { name, root })}`)
}

function linkKey(attrs: Attrs): string | undefined {
  if (attrs.rel === "canonical") return "canonical"
  if (attrs.rel === undefined || attrs.href === undefined) return undefined
  return JSON.stringify([attrs.rel, attrs.href, attrs.hreflang, attrs.media])
}

function scriptKey(attrs: Attrs): string | undefined {
  return attrs.id ?? attrs.src
}

type TagInput = TagAttrs & BodyOk

/** The attributes of a tag input without its options (`key`, `tagPosition`, `tagPriority`, which are never written as attributes). */
function split(input: TagInput): {
  key: string | undefined
  position: TagPosition | undefined
  priority: TagPriority | undefined
  attrs: Attrs
} {
  const attrs: Attrs = {}
  for (const name of Object.keys(input)) {
    const value = input[name]
    if (value === undefined || name === "key" || name === "tagPosition" || name === "tagPriority") continue
    if (name === "__proto__")
      Object.defineProperty(attrs, name, { value, enumerable: true, writable: true, configurable: true })
    else attrs[name] = value
  }
  return { key: input.key, position: input.tagPosition, priority: input.tagPriority, attrs }
}

/** The slot a tag takes by its own attributes (an explicit `key` is not in the document, so it is not read). */
function slotOf(tag: string, attrs: Attrs): string | undefined {
  const key =
    tag === "meta"
      ? (arrayableMetaKey(attrs) ?? metaKey(attrs))
      : tag === "link"
        ? linkKey(attrs)
        : tag === "script"
          ? scriptKey(attrs)
          : tag === "base"
            ? "base"
            : undefined
  return key === undefined ? undefined : `${tag}|${key}`
}

function tagSlot(t: HeadTag): string | undefined {
  const attrs: Attrs = {}
  for (const [name, value] of Object.entries(t.attrs)) if (typeof value === "string") attrs[name] = value
  return slotOf(t.tag, attrs)
}

/** A `data-hamur-head="s"` element gives its slot up to a client tag that takes it, so the document never holds both. */
function elementSlot(el: HeadElement): string | undefined {
  const attrs: Attrs = {}
  for (const name of el.getAttributeNames()) attrs[name] = el.getAttribute(name) ?? ""
  return slotOf(el.tagName.toLowerCase(), attrs)
}

type MetaInput = Pick<ReturnType<typeof split>, "key" | "priority" | "attrs"> & { group?: string }
const fixedMeta = new WeakMap<HeadInput, MetaInput[]>()

function metaInputs(entry: HeadInput): MetaInput[] {
  const held = fixedMeta.get(entry)
  if (held) return held.map((meta) => ({ ...meta, attrs: { ...meta.attrs } }))
  const metas = (entry.meta ?? []).map((input) => {
    const { key, priority, attrs } = split(input)
    return { key, priority, attrs, group: key === undefined ? arrayableMetaKey(attrs) : undefined }
  })
  if (fixed.has(entry))
    fixedMeta.set(
      entry,
      metas.map((meta) => ({ ...meta, attrs: { ...meta.attrs } })),
    )
  return metas
}

function metaGroups(metas: MetaInput[], fromServer: boolean) {
  const groups = new Map<string, HeadTag[]>()
  const rooted = new Set<string>()
  for (const { attrs, group } of metas) {
    if (group === undefined) continue
    const name = (attrs.name ?? attrs.property)!
    if (structuredRoot(name) === name) rooted.add(group)
  }
  for (const { attrs, priority, group } of metas) {
    if (group === undefined) continue
    const name = (attrs.name ?? attrs.property)!
    const root = structuredRoot(name)
    if (root !== undefined && !rooted.has(group)) {
      ignoreStructured(name, root)
      continue
    }
    const tags = groups.get(group)
    const tag: HeadTag = { tag: "meta", attrs, priority }
    if (fromServer) tag.server = true
    if (tags) tags.push(tag)
    else groups.set(group, [tag])
  }
  return groups
}

function resolveTags(entries: HeadInput[], server?: readonly boolean[]): HeadTag[] {
  const slots = new Map<string, HeadTag | HeadTag[]>()
  let unkeyed = 0
  let fromServer = false
  const add = (kind: HeadTag["tag"], explicit: string | undefined, derived: string | undefined, value: HeadTag) => {
    const key = explicit ?? derived
    if (fromServer) value.server = true
    slots.set(key === undefined ? `#${unkeyed++}` : `${kind}|${key}`, value)
  }
  for (const [index, entry] of entries.entries()) {
    fromServer = server?.[index] === true
    const metas = metaInputs(entry)
    const groups = metas.some((meta) => meta.group !== undefined) ? metaGroups(metas, fromServer) : undefined
    for (const { key, attrs, priority, group } of metas) {
      if (group === undefined) add("meta", key, metaKey(attrs), { tag: "meta", attrs, priority })
      else {
        const tags = groups?.get(group)
        if (tags) {
          slots.set("meta|" + group, tags)
          groups!.delete(group)
        }
      }
    }
    if (entry.base) {
      const attrs: Attrs = {}
      if (entry.base.href !== undefined) attrs.href = entry.base.href
      if (entry.base.target !== undefined) attrs.target = entry.base.target
      add("base", "base", undefined, { tag: "base", attrs })
    }
    for (const input of entry.link ?? []) {
      const { key, position, priority, attrs } = split(input)
      add("link", key, linkKey(attrs), { tag: "link", attrs, position, priority })
    }
    for (const { innerHTML, ...input } of entry.script ?? []) {
      const { key, position, priority, attrs } = split(input as TagInput)
      const tag: HeadTag =
        typeof innerHTML === "function"
          ? { tag: "script", attrs, innerHTML: "", prehydrate: innerHTML, position, priority }
          : { tag: "script", attrs, innerHTML: innerHTML ?? "", position, priority }
      // A module runs after the HTML was parsed wherever its tag is, and a swap reads page scripts from `<head>` only.
      if (isPageScript(tag)) tag.position = undefined
      add("script", key, scriptKey(attrs), tag)
    }
    for (const thing of entry.jsonLd === undefined ? [] : Array.isArray(entry.jsonLd) ? entry.jsonLd : [entry.jsonLd]) {
      const id = "@id" in thing && typeof thing["@id"] === "string" ? thing["@id"] : undefined
      add("script", undefined, id === undefined ? undefined : `ld+json:${id}`, {
        tag: "script",
        attrs: { type: "application/ld+json" },
        innerHTML: jsonForScript({ "@context": "https://schema.org", ...thing }),
      })
    }
    for (const { key, innerHTML, media, tagPosition, tagPriority } of entry.style ?? []) {
      add("style", key, undefined, {
        tag: "style",
        attrs: media === undefined ? {} : { media },
        innerHTML,
        position: tagPosition,
        priority: tagPriority,
      })
    }
    for (const { key, innerHTML, tagPosition, tagPriority } of entry.noscript ?? []) {
      add("noscript", key, undefined, {
        tag: "noscript",
        attrs: {},
        innerHTML,
        position: tagPosition,
        priority: tagPriority,
      })
    }
  }
  const tags: HeadTag[] = []
  for (const slot of slots.values())
    if (Array.isArray(slot)) tags.push(...slot)
    else tags.push(slot)
  return tags
}

const PARAM = /%([A-Za-z_][A-Za-z\d_]*)(?:\.([A-Za-z_][A-Za-z\d_]*))?/g
const SEPARATOR_MARK = "\u0000"

type Params = Record<string, string | Record<string, string>>

/** The entries' `templateParams` merged per key, over the separator and `site` defaults. */
function paramsOf(entries: HeadInput[], site: SiteConfig | undefined): Params {
  const params: Params = Object.create(null)
  params.separator = "|"
  const defaults: Record<string, string> = Object.create(null)
  if (site?.name !== undefined) defaults.name = site.name
  if (site?.url !== undefined) defaults.url = site.url
  if (site?.description !== undefined) defaults.description = site.description
  params.site = defaults
  for (const entry of entries) {
    const given = entry.templateParams
    if (!given) continue
    for (const key of Object.keys(given)) {
      const value = given[key]
      const held = params[key]
      if (typeof value === "string") params[key] = value
      else if (value && typeof value === "object") {
        const merged: Record<string, string> = Object.create(null)
        if (held && typeof held === "object") Object.assign(merged, held)
        for (const sub of Object.keys(value)) if (typeof value[sub] === "string") merged[sub] = value[sub]!
        params[key] = merged
      }
    }
  }
  return params
}

/** The `%name` and `%name.sub` of `text`; every separator is left as a mark for `settleSeparators`. */
function substitute(text: string, params: Params): { text: string; used: boolean } {
  if (!text.includes("%")) return { text, used: false }
  let used = false
  const out = text.replace(PARAM, (whole, name: string, sub: string | undefined) => {
    if (name === "s") return whole
    const value = params[name]
    const found =
      typeof value === "string"
        ? sub === undefined
          ? value
          : undefined
        : sub === undefined || value === undefined
          ? undefined
          : value[sub]
    if (found === undefined) return whole
    used = true
    return name === "separator" ? SEPARATOR_MARK : found
  })
  return { text: out, used }
}

function settleSeparators(text: string, params: Params): string {
  if (!text.includes(SEPARATOR_MARK)) return text
  const separator = typeof params.separator === "string" ? params.separator : "|"
  const mark = SEPARATOR_MARK
  const run = new RegExp(`(?:\\s*${mark}\\s*)+`, "g")
  const joined = text.replace(run, (found, at: number) =>
    at === 0 || at + found.length === text.length ? "" : ` ${mark} `,
  )
  return joined.trim().split(mark).join(separator)
}

function withParams(text: string, params: Params): string {
  return settleSeparators(substitute(text, params).text, params)
}

function resolveTitle(entries: HeadInput[], site?: SiteConfig): string | undefined {
  let title: string | undefined
  let template: HeadInput["titleTemplate"]
  for (const entry of entries) {
    if (entry.title !== undefined) title = entry.title
    if (entry.titleTemplate !== undefined) template = entry.titleTemplate
  }
  const params = paramsOf(entries, site)
  if (title !== undefined) title = substitute(title, params).text
  if (typeof template === "function") {
    const result = template(title === undefined ? undefined : settleSeparators(title, params))
    return typeof result === "string" ? withParams(result, params) : result
  }
  if (template === undefined || template === "")
    return title === undefined ? undefined : settleSeparators(title, params)
  const { text, used } = substitute(template, params)
  if (title === undefined && !used) return undefined
  const filled = text.replace(/%s/g, () => title ?? "")
  const result = settleSeparators(filled, params)
  return title === undefined && result === "" ? undefined : result
}

function paramTags(tags: HeadTag[], params: Params): HeadTag[] {
  return tags.map((t) => {
    const content = t.tag === "meta" ? t.attrs.content : undefined
    if (typeof content !== "string" || !content.includes("%")) return t
    const next = withParams(content, params)
    return next === content ? t : { ...t, attrs: { ...t.attrs, content: next } }
  })
}

function resolveAttrs(entries: HeadInput[], field: "htmlAttrs" | "bodyAttrs"): Attrs | undefined {
  const sources = []
  for (const entry of entries) {
    const given = entry[field]
    if (given) sources.push(given)
  }
  return sources.length ? Object.assign({}, ...sources) : undefined
}

/** The attribute names only `server` entries set: the client never owns them, so they stay after hydration. */
function serverOnlyAttrs(
  entries: HeadInput[],
  server: readonly boolean[],
  field: "htmlAttrs" | "bodyAttrs",
): Set<string> | undefined {
  if (!server.includes(true)) return undefined
  const names = new Set<string>()
  for (const [index, entry] of entries.entries())
    if (server[index]) for (const name of Object.keys(entry[field] ?? {})) names.add(name)
  for (const [index, entry] of entries.entries())
    if (!server[index]) for (const name of Object.keys(entry[field] ?? {})) names.delete(name)
  return names
}

const PRIORITY_RANK = { critical: 0, high: 1, low: 3 } as const
const LAYER_RANK: Record<HeadLayer, number> = { base: 0, config: 1, files: 2, plugin: 3, route: 4, component: 5 }

const priorityRank = (t: HeadTag) => (t.priority === undefined ? 2 : (PRIORITY_RANK[t.priority] ?? 2))

const TITLE_WEIGHT = 2

/** The Capo weight of a tag, 1 (`http-equiv` meta) to 11 (everything else). */
function tagWeight(t: HeadTag): number {
  const present = (name: string) => !absent(t.attrs[name])
  const rels = t.tag === "link" && present("rel") ? String(t.attrs.rel).toLowerCase().split(/\s+/) : []
  if (t.tag === "meta") return present("http-equiv") ? 1 : 11
  if (t.tag === "link") {
    if (rels.includes("preconnect")) return 3
    if (rels.includes("stylesheet")) return 7
    if (rels.includes("preload") || rels.includes("modulepreload")) return 8
    if (rels.includes("prefetch") || rels.includes("dns-prefetch") || rels.includes("prerender")) return 10
    return 11
  }
  if (t.tag === "style") return /@import/i.test(t.innerHTML ?? "") ? 5 : 7
  if (t.tag === "script") {
    const type = present("type") ? String(t.attrs.type) : undefined
    if (!isExecutedScriptType(type)) return 11
    if (present("defer") || type?.trim().toLowerCase() === "module") return 9
    if (present("src") && present("async")) return 4
    return 6
  }
  return 11
}

const orderKey = (t: HeadTag) => priorityRank(t) * 100 + tagWeight(t)
const TITLE_KEY = 2 * 100 + TITLE_WEIGHT

/** Where the `<title>` goes in a list `orderForDocument` sorted: before the first tag that sorts after it. */
function titleIndex(list: HeadTag[]): number {
  const at = list.findIndex((t) => orderKey(t) > TITLE_KEY)
  return at === -1 ? list.length : at
}

/** Charset, viewport and `base` first; the rest by priority (`critical`, `high`, unset, `low`), then Capo weight, insertion order within both; the body positions apart. */
function orderForDocument(tags: HeadTag[]): {
  before: HeadTag[]
  after: HeadTag[]
  bodyOpen: HeadTag[]
  bodyClose: HeadTag[]
} {
  const charset: HeadTag[] = []
  const viewport: HeadTag[] = []
  const base: HeadTag[] = []
  const after: HeadTag[] = []
  const bodyOpen: HeadTag[] = []
  const bodyClose: HeadTag[] = []
  for (const t of tags) {
    if (t.tag === "meta" && "charset" in t.attrs) charset.push(t)
    else if (t.tag === "meta" && t.attrs.name === "viewport") viewport.push(t)
    else if (t.tag === "base") base.push(t)
    else if (t.position === "bodyOpen") bodyOpen.push(t)
    else if (t.position === "bodyClose") bodyClose.push(t)
    else after.push(t)
  }
  const byPriority = (list: HeadTag[]) => {
    if (list.length < 2) return list
    const keys = list.map(orderKey)
    for (let i = 1; i < keys.length; i++) {
      if (keys[i]! >= keys[i - 1]!) continue
      const ranked = list.map((tag, index) => ({ tag, key: keys[index]! }))
      ranked.sort((a, b) => a.key - b.key)
      return ranked.map((item) => item.tag)
    }
    return list
  }
  return {
    before: charset.concat(viewport, base),
    after: byPriority(after),
    bodyOpen: byPriority(bodyOpen),
    bodyClose: byPriority(bodyClose),
  }
}

/** The body text the server writes for a tag, which is also what the browser exposes as `textContent` of the parsed element. */
function tagText(t: HeadTag): string {
  if (t.tag === "style") return escapeInlineStyle(t.innerHTML ?? "")
  if (t.tag === "script") return escapeInlineScript(t.innerHTML ?? "")
  if (t.tag === "noscript") return escapeInlineNoscript(t.innerHTML ?? "")
  return ""
}

function serialize(t: HeadTag): string {
  const attrs =
    HEAD_MARK in t.attrs
      ? attrText({ ...t.attrs, [HEAD_MARK]: t.server ? "s" : true })
      : tagAttrText(t.attrs, t.server ? `${HEAD_MARK}="s"` : HEAD_MARK)
  if (t.tag === "meta" || t.tag === "link" || t.tag === "base") return `<${t.tag} ${attrs}>`
  return `<${t.tag} ${attrs}>${tagText(t)}</${t.tag}>`
}

/** `nonce` is left out: a browser hides it once parsed, so the server's script still matches its entry. */
function signatureOf(tag: string, attrs: Array<[string, string]>, text: string): string {
  const sorted = attrs
    .filter(([name]) => name !== HEAD_MARK && name !== "nonce")
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  return `${tag.toLowerCase()}|${JSON.stringify(sorted)}|${text}`
}

function tagSignature(t: HeadTag): string {
  const attrs: Array<[string, string]> = []
  for (const [name, value] of Object.entries(t.attrs)) {
    if (value === undefined || value === null || value === false) continue
    attrs.push([name, value === true ? "" : String(value)])
  }
  return signatureOf(t.tag, attrs, tagText(t))
}

function elementSignature(el: HeadElement): string {
  const attrs = el.getAttributeNames().map((name): [string, string] => [name, el.getAttribute(name) ?? ""])
  const tag = el.tagName.toLowerCase()
  return signatureOf(tag, attrs, tag === "meta" || tag === "link" || tag === "base" ? "" : (el.textContent ?? ""))
}

const ABSOLUTE_PROPERTIES = new Set([
  "og:image",
  "og:image:url",
  "og:image:secure_url",
  "og:video",
  "og:audio",
  "og:url",
])

/** The twitter card rule and the absolute URL rule, which read the final tags. */
function siteRules(tags: HeadTag[], site: SiteConfig | undefined, baseURL: string): HeadTag[] {
  if (!site) return tags
  const root = site.url === undefined ? undefined : `${site.url}${baseURL.replace(/\/+$/, "")}/`
  const absolute = (value: unknown) => {
    if (root === undefined || typeof value !== "string" || value === "") return value
    try {
      return new URL(value, root).href
    } catch {
      return value
    }
  }
  const out =
    root === undefined
      ? tags
      : tags.map((t): HeadTag => {
          if (t.tag === "meta") {
            const property = typeof t.attrs.property === "string" ? t.attrs.property : undefined
            const name = typeof t.attrs.name === "string" ? t.attrs.name : undefined
            if ((property !== undefined && ABSOLUTE_PROPERTIES.has(property)) || name === "twitter:image") {
              const content = absolute(t.attrs.content)
              return content === t.attrs.content ? t : { ...t, attrs: { ...t.attrs, content } }
            }
          } else if (
            t.tag === "link" &&
            typeof t.attrs.rel === "string" &&
            /(^|\s)(canonical|alternate)(\s|$)/i.test(t.attrs.rel)
          ) {
            const href = absolute(t.attrs.href)
            return href === t.attrs.href ? t : { ...t, attrs: { ...t.attrs, href } }
          }
          return t
        })
  if (!site.headDefaults) return out
  const images = out.filter((t) => t.tag === "meta" && t.attrs.property === "og:image")
  const hasCard = out.some((t) => t.tag === "meta" && t.attrs.name === "twitter:card")
  if (!images.length || hasCard) return out
  const card: HeadTag = { tag: "meta", attrs: { name: "twitter:card", content: "summary_large_image" } }
  if (images.every((t) => t.server)) card.server = true
  return [...out, card]
}

const fixed = new WeakSet<HeadInput>()
const paramUse = new WeakMap<HeadInput, boolean>()
const usesParams = (input: HeadInput): boolean => {
  let known = paramUse.get(input)
  if (known === undefined) paramUse.set(input, (known = JSON.stringify(input).includes("%")))
  return known
}
/** What `render` kept for a list of fixed entries: by site, `noindex` and then each entry in order. */
interface KeptRender {
  render?: HeadRender
  next?: WeakMap<HeadInput, KeptRender>
}
const NO_SITE = {}
const keptRenders = new WeakMap<object, { indexed: KeptRender; noindex: KeptRender }>()
/** The tags `render()` wrote, before and after the nonce; what a caller asks about them is read from here. */
interface Written {
  tags: HeadTag[]
  final: HeadTag[]
  subresource: CreateHeadOptions["subresource"]
}
const written = new WeakMap<HeadRender, Written>()

/** A function `innerHTML` as the text of a script that calls it, marked as a server tag so the browser keeps the one that ran. */
function withSource(t: HeadTag): HeadTag {
  if (!t.prehydrate) return t
  const source = functionSource(t.prehydrate)
  // Read in place: behind the module-level isDev the production client kept checkStandalone and its tokenizer.
  if ((import.meta as { dev?: boolean }).dev) checkStandalone(source, "head script innerHTML")
  return { ...t, innerHTML: `(${source})()`, server: true }
}

const absent = (value: unknown) => value === undefined || value === null || value === false

/** A script, a style or a nonce-checked link without a `nonce` of its own; `nonce: false` or `null` opts out. */
function takesNonce(t: HeadTag): boolean {
  if (t.attrs.nonce !== undefined) return false
  if (t.tag === "script" || t.tag === "style") return true
  return (
    t.tag === "link" &&
    !absent(t.attrs.rel) &&
    linkTakesNonce(String(t.attrs.rel), absent(t.attrs.as) ? "" : String(t.attrs.as))
  )
}

const isPageScript = (t: HeadTag) => t.tag === "script" && t.attrs[PAGE_SCRIPT] === "" && !absent(t.attrs.src)

/** Each page script `render()` wrote, with the `modulepreload` that takes its place. */
function pageScriptLinks(render: HeadRender): ReadonlyMap<string, string> | undefined {
  const own = written.get(render)?.final.filter(isPageScript)
  if (!own?.length) return undefined
  return new Map(
    own.map((t) => {
      const { src, integrity, crossorigin, nonce } = t.attrs
      const attrs = { rel: "modulepreload", href: src, [PAGE_SCRIPT]: "", integrity, crossorigin, nonce }
      return [serialize(t), serialize({ tag: "link", attrs, ...(t.server ? { server: true } : {}) })]
    }),
  )
}

/** The head of a page the client hydrates: each page script as its `modulepreload`, since a module tag would run before hydration; the client adds the tag after it. */
export function preloadPageScripts(render: HeadRender): HeadRender {
  const links = pageScriptLinks(render)
  if (links)
    for (const list of [render.head, render.bodyOpen, render.bodyClose])
      for (const [at, tag] of list.entries()) list[at] = links.get(tag) ?? tag
  return render
}

const linkRel = (t: HeadTag) => (t.tag === "link" && !absent(t.attrs.rel) ? String(t.attrs.rel) : undefined)
const linkAs = (t: HeadTag) => (absent(t.attrs.as) ? "" : String(t.attrs.as))

/** `t` with the `integrity` and `crossorigin` of the build file its `src` or `href` names, by the rule of `assetAttributes`. */
function withSubresource(t: HeadTag, subresource: CreateHeadOptions["subresource"]): HeadTag {
  if (!subresource || !absent(t.attrs.integrity)) return t
  const rel = linkRel(t)
  const url = t.tag === "script" ? t.attrs.src : rel !== undefined ? t.attrs.href : undefined
  if (absent(url)) return t
  const found = subresource(String(url))
  if (!found?.integrity) return t
  const given = absent(t.attrs.crossorigin) ? (found.crossOrigin ?? false) : false
  const added = assetAttributes(rel, linkAs(t), { integrity: found.integrity, crossOrigin: given })
  return added.length ? { ...t, attrs: { ...t.attrs, ...Object.fromEntries(added) } } : t
}

/** A `script` with `src`, a `modulepreload` or a `preload` as `script`: what `script-src` governs. */
function loadsScript(t: HeadTag): boolean {
  if (t.tag === "script") return !absent(t.attrs.src)
  if (t.tag !== "link") return false
  const rels = linkRel(t)?.toLowerCase().split(/\s+/) ?? []
  return rels.includes("modulepreload") || (rels.includes("preload") && linkAs(t).trim().toLowerCase() === "script")
}

/** The `'<algorithm>-…'` source of each build script or `modulepreload` `render()` gave an `integrity` and of each page script that has one, for a hash policy with `'strict-dynamic'`. */
export function scriptDigestsOf(render: HeadRender): readonly string[] {
  const found = written.get(render)
  if (!found) return []
  const { tags, subresource } = found
  const digests = new Set<string>()
  for (const t of tags) {
    if (!loadsScript(t) || absent(t.attrs.integrity)) continue
    if (
      isPageScript(t) ||
      subresource?.(String(t.tag === "script" ? t.attrs.src : t.attrs.href))?.integrity === t.attrs.integrity
    )
      digests.add(`'${String(t.attrs.integrity)}'`)
  }
  return [...digests]
}

/** The text of each executed inline `script` entry `render()` wrote, as written, for the hash policy. */
export function inlineScriptsOf(render: HeadRender): readonly string[] {
  return executedScripts(written.get(render)?.tags ?? [])
}

/** The text of each inline `style` entry `render()` wrote, as written, for the hash policy. */
export function inlineStylesOf(render: HeadRender): readonly string[] {
  const styles: string[] = []
  for (const tag of written.get(render)?.tags ?? []) if (tag.tag === "style") styles.push(tagText(tag))
  return styles
}

function executedScripts(tags: HeadTag[]): string[] {
  const texts: string[] = []
  for (const t of tags) {
    if (t.tag !== "script" || !absent(t.attrs.src)) continue
    const type = t.attrs.type
    if (isExecutedScriptType(absent(type) ? undefined : String(type))) texts.push(tagText(t))
  }
  return texts
}

/** A head the same for every request of a build, as the app config's; `render` keeps its output for a list of such entries. */
export function fixedHead(input: HeadInput): HeadInput {
  fixed.add(input)
  return input
}

interface Applied {
  signature: string
  el: HeadElement
}

/** What `apply()` wrote last, per placement, in document order; the server-held elements with their slots. */
interface AppliedState {
  head: Applied[]
  body: Applied[]
  serverHeld: Array<[string, HeadElement]>
}

const rescans = new WeakMap<Head, () => void>()
const pageScriptLists = new WeakMap<Head, (applied: () => void) => () => PageScriptTag[]>()

/** The page scripts `head` names now, in head order. `apply()` adds no tag for them and calls `applied` each time it finds one named. */
export function takePageScripts(head: Head, applied: () => void): () => PageScriptTag[] {
  return pageScriptLists.get(head)!(applied)
}

export function createHead({
  document,
  nonce,
  subresource,
  site,
  baseURL = "/",
  noindex = false,
}: CreateHeadOptions = {}): Head {
  const entries: Array<{ input: HeadInput; rank: number; server: boolean }> = []
  const inputs = () => entries.map((entry) => entry.input)
  const clientInputs = () => {
    const client: HeadInput[] = []
    for (const entry of entries) if (!entry.server) client.push(entry.input)
    return client
  }
  const resolved = (all: HeadInput[], server?: readonly boolean[]) =>
    headRules.reduce(
      (tags, rule) => rule(tags, site, noindex),
      siteRules(paramTags(resolveTags(all, server), paramsOf(all, site)), site, baseURL),
    )

  let originalTitle: string | undefined
  let documentNonce: string | undefined
  const setAttrs: Partial<Record<"html" | "body", Map<string, string | null>>> = {}
  const adopted = { html: false, body: false }
  const safeValues: Partial<Record<"html" | "body", Map<string, string>>> = {}
  let last: AppliedState | undefined
  let scriptsApplied: (() => void) | undefined

  /** Where `render` keeps its output: every entry fixed and none from the server, without params, a title template function, a nonce, a subresource or a site URL. */
  function keptSlot(): KeptRender | undefined {
    if (nonce || subresource || site?.url !== undefined || !entries.length) return undefined
    for (const { input, server } of entries)
      if (server || !fixed.has(input) || usesParams(input) || typeof input.titleTemplate === "function")
        return undefined
    let roots = keptRenders.get(site ?? NO_SITE)
    if (!roots) keptRenders.set(site ?? NO_SITE, (roots = { indexed: {}, noindex: {} }))
    let slot = noindex ? roots.noindex : roots.indexed
    for (const { input } of entries) {
      slot.next ??= new WeakMap()
      let next = slot.next.get(input)
      if (!next) slot.next.set(input, (next = {}))
      slot = next
    }
    return slot
  }

  function listPageScripts(): PageScriptTag[] {
    const all = clientInputs()
    const named = (script: Readonly<Record<string, unknown>>) => script[PAGE_SCRIPT] === ""
    if (!all.some((input) => input.script?.some(named))) return []
    return orderForDocument(resolved(all).filter(isPageScript)).after.map(({ attrs }) => ({
      src: String(attrs.src),
      ...(absent(attrs.integrity) ? {} : { integrity: String(attrs.integrity) }),
      ...(absent(attrs.crossorigin) ? {} : { crossorigin: String(attrs.crossorigin) }),
    }))
  }

  function syncAttrs(which: "html" | "body", el: HeadElement | null, wanted: Attrs, safe: ReadonlySet<string>) {
    if (!el) return
    const own = (setAttrs[which] ??= new Map())
    const saved = (safeValues[which] ??= new Map())
    const fromServer = new Set<string>()
    if (!adopted[which]) {
      adopted[which] = true
      for (const name of (el.getAttribute(HEAD_ATTRS_MARK) ?? "").split(",")) if (name) fromServer.add(name)
      for (const name of fromServer) own.set(name, null)
      el.removeAttribute(HEAD_ATTRS_MARK)
    }
    for (const [name, original] of [...own]) {
      if (name in wanted) continue
      saved.delete(name.toLowerCase())
      if (original === null) el.removeAttribute(name)
      else el.setAttribute(name, trustedAttribute(which, name, original))
      own.delete(name)
    }
    for (const [name, value] of Object.entries(wanted)) {
      if (!validName(name)) continue
      if (!own.has(name)) own.set(name, el.getAttribute(name))
      const key = name.toLowerCase()
      if (safe.has(key)) {
        const last = saved.get(key)
        saved.set(key, value)
        if (fromServer.has(key) || last === value) continue
      }
      if (el.getAttribute(name) !== value) el.setAttribute(name, trustedAttribute(which, name, value))
    }
  }

  const head: Head = {
    push(input, options) {
      const entry = { input, rank: LAYER_RANK[options?.layer ?? "component"], server: options?.server === true }
      let at = entries.length
      while (at > 0 && entries[at - 1]!.rank > entry.rank) at--
      entries.splice(at, 0, entry)
      return {
        patch(next) {
          entry.input = next
        },
        dispose() {
          const index = entries.indexOf(entry)
          if (index !== -1) entries.splice(index, 1)
        },
      }
    },

    render() {
      const slot = keptSlot()
      const hit = slot?.render
      if (hit) {
        const copy = {
          htmlAttrs: hit.htmlAttrs,
          head: hit.head.slice(),
          bodyOpen: hit.bodyOpen.slice(),
          bodyClose: hit.bodyClose.slice(),
          bodyAttrs: hit.bodyAttrs,
        }
        written.set(copy, written.get(hit)!)
        return copy
      }
      const all = inputs()
      const server = entries.map((entry) => entry.server)
      const tags = resolved(all, server).map((t) => withSource(subresource ? withSubresource(t, subresource) : t))
      const final = nonce ? tags.map((t) => (takesNonce(t) ? { ...t, attrs: { ...t.attrs, nonce } } : t)) : tags
      const { before, after, bodyOpen, bodyClose } = orderForDocument(final)
      const head = before.map(serialize)
      const title = resolveTitle(clientInputs(), site)
      for (const tag of after) head.push(serialize(tag))
      if (title !== undefined)
        head.splice(before.length + titleIndex(after), 0, "<title>" + escapeHtml(title) + "</title>")
      const result = {
        htmlAttrs: attrText(resolveAttrs(all, "htmlAttrs"), [], serverOnlyAttrs(all, server, "htmlAttrs")),
        head,
        bodyOpen: bodyOpen.map(serialize),
        bodyClose: bodyClose.map(serialize),
        bodyAttrs: attrText(resolveAttrs(all, "bodyAttrs"), [], serverOnlyAttrs(all, server, "bodyAttrs")),
      }
      written.set(result, { tags, final, subresource })
      if (slot) {
        const kept = {
          htmlAttrs: result.htmlAttrs,
          head: head.slice(),
          bodyOpen: result.bodyOpen.slice(),
          bodyClose: result.bodyClose.slice(),
          bodyAttrs: result.bodyAttrs,
        }
        written.set(kept, written.get(result)!)
        slot.render = kept
      }
      return result
    },

    apply() {
      if (!document) throw new DiagnosticError(HAMUR_E3027, {})
      const all = clientInputs()

      const title = resolveTitle(all, site)
      if (title !== undefined) {
        if (originalTitle === undefined) originalTitle = document.title
        if (document.title !== title) document.title = title
      } else if (originalTitle !== undefined) {
        document.title = originalTitle
        originalTitle = undefined
      }

      const body = document.body
      let state = last
      if (!state) {
        state = { head: [], body: [], serverHeld: [] }
        for (const [where, root] of [
          ["head", document.head],
          ["body", body],
        ] as const) {
          if (!root) continue
          for (const el of Array.from(root.querySelectorAll(`[${HEAD_MARK}]`))) {
            if (el.getAttribute(PAGE_SCRIPT) === "") continue
            if (el.getAttribute(HEAD_MARK) === "s") {
              const slot = elementSlot(el)
              if (slot !== undefined) state.serverHeld.push([slot, el])
            } else state[where].push({ signature: elementSignature(el), el })
          }
        }
      }
      const connected = (el: HeadElement) => el.isConnected !== false
      const existing = { head: new Map<string, HeadElement[]>(), body: new Map<string, HeadElement[]>() }
      const known = {
        head: state.head.filter(({ el }) => connected(el)),
        body: state.body.filter(({ el }) => connected(el)),
      }
      for (const where of ["head", "body"] as const) {
        for (const { signature, el } of known[where]) {
          const list = existing[where].get(signature)
          if (list) list.push(el)
          else existing[where].set(signature, [el])
        }
      }
      let serverHeld = state.serverHeld.filter(([, el]) => connected(el))
      const tags = resolved(all)
      const { before, after, bodyOpen, bodyClose } = orderForDocument(
        tags.filter((t) => !t.prehydrate && !isPageScript(t)),
      )
      if (serverHeld.length) {
        const taken = new Set([...before, ...after, ...bodyOpen, ...bodyClose].map(tagSlot))
        serverHeld = serverHeld.filter(([slot, el]) => {
          if (!taken.has(slot)) return true
          el.remove()
          return false
        })
      }
      const nonceOf = (tag: HeadTag) =>
        takesNonce(tag) && (documentNonce ??= cspNonce(document.head)) ? documentNonce : undefined
      const reused = new Set<HeadElement>()
      const placed: Applied[] = []
      const created = { bodyOpen: [] as Applied[], bodyClose: [] as Applied[] }
      // A structured property belongs to the root tag before it, so what follows a new one of its root is moved after it.
      const renewed = new Set<string>()
      for (const [where, list] of [
        ["head", [...before, ...after]],
        ["body", bodyOpen],
        ["body", bodyClose],
      ] as const) {
        if (where === "body" && !body) continue
        for (const found of list) {
          const tag = withSubresource(found, subresource)
          const signature = tagSignature(tag)
          const reuse = existing[where].get(signature)?.shift()
          const root = tag.tag === "meta" ? structuredRoot(String(tag.attrs.property ?? tag.attrs.name)) : undefined
          if (reuse) {
            reused.add(reuse)
            if (where === "head") {
              placed.push({ signature, el: reuse })
              if (root !== undefined && renewed.has(root)) document.head.append(reuse)
            }
            continue
          }
          const el = document.createElement(tag.tag)
          for (const [name, value] of Object.entries(tag.attrs)) {
            if (value === undefined || value === null || value === false || !validName(name)) continue
            el.setAttribute(name, trustedAttribute(tag.tag, name, value === true ? "" : String(value)))
          }
          el.setAttribute(HEAD_MARK, "")
          const nonceValue = nonceOf(tag)
          if (nonceValue) el.nonce = nonceValue
          const text = tagText(tag)
          if (text) el.textContent = tag.tag === "script" ? trustedScript(text) : text
          if (where === "head") {
            document.head.append(el)
            placed.push({ signature, el })
            if (root !== undefined) renewed.add(root)
          } else if (tag.position === "bodyOpen") created.bodyOpen.push({ signature, el })
          else {
            body!.append(el)
            created.bodyClose.push({ signature, el })
          }
        }
      }
      for (let i = created.bodyOpen.length - 1; i >= 0; i--) body!.prepend(created.bodyOpen[i]!.el)
      for (const stale of [...existing.head.values(), ...existing.body.values()]) for (const el of stale) el.remove()
      const kept = (list: Applied[]) => list.filter(({ el }) => reused.has(el))
      last = {
        head: placed,
        body: [...created.bodyOpen, ...kept(known.body), ...created.bodyClose],
        serverHeld,
      }

      const safe = new Set(all.flatMap((entry) => entry.hydrationSafe ?? []).map((name) => name.toLowerCase()))
      syncAttrs("html", document.documentElement, resolveAttrs(all, "htmlAttrs") ?? {}, safe)
      syncAttrs("body", document.body, resolveAttrs(all, "bodyAttrs") ?? {}, safe)
      if (scriptsApplied && tags.some(isPageScript)) scriptsApplied()
    },
  }
  rescans.set(head, () => (last = undefined))
  pageScriptLists.set(head, (applied) => {
    scriptsApplied = applied
    return listPageScripts
  })
  return head
}

providePart("head", { create: createHead, scripts: takePageScripts })

/**
 * `head` for a hydrating app. An `apply()` asked before `release()` runs once at `release()`, as the server's tags
 * of the entries the hydrating paint has not pushed yet would be removed as stale; after it, `apply()` runs at once.
 */
export function holdApply(head: Head): { head: Head; release(): void } {
  let asked: boolean | undefined = false
  return {
    head: {
      push: (input, options) => head.push(input, options),
      render: () => head.render(),
      apply() {
        if (asked === undefined) head.apply()
        else asked = true
      },
    },
    release() {
      const pending = asked
      asked = undefined
      rescans.get(head)?.()
      if (pending) head.apply()
    },
  }
}

export interface OgImage {
  url: string
  secureUrl?: string
  type?: string
  width?: number
  height?: number
  alt?: string
}

export interface SeoMetaInput {
  title?: string
  titleTemplate?: HeadInput["titleTemplate"]
  description?: string
  robots?: string
  author?: string
  keywords?: string
  themeColor?: string | Array<{ media: string; color: string }>
  colorScheme?: "normal" | "light" | "dark" | "light dark" | "dark light" | "only light" | (string & {})
  ogTitle?: string
  ogDescription?: string
  ogImage?: string | OgImage | OgImage[]
  ogUrl?: string
  ogType?: string
  ogSiteName?: string
  ogLocale?: string
  articlePublishedTime?: string
  articleModifiedTime?: string
  articleExpirationTime?: string
  articleAuthor?: string | string[]
  articleSection?: string
  articleTag?: string | string[]
  twitterCard?: string
  twitterTitle?: string
  twitterDescription?: string
  twitterImage?: string | { url: string; alt?: string }
  twitterSite?: string
  twitterCreator?: string
  googleSiteVerification?: string | string[]
  yandexVerification?: string
  bingVerification?: string
  appleMobileWebAppCapable?: boolean
  appleMobileWebAppTitle?: string
  appleMobileWebAppStatusBarStyle?: "default" | "black" | "black-translucent"
  alIosUrl?: string
  alIosAppStoreId?: string
  alIosAppName?: string
  alAndroidUrl?: string
  alAndroidPackage?: string
  alAndroidAppName?: string
}

export const SEO_META_KEYS = {
  description: ["name", "description"],
  robots: ["name", "robots"],
  author: ["name", "author"],
  keywords: ["name", "keywords"],
  themeColor: ["name", "theme-color"],
  colorScheme: ["name", "color-scheme"],
  ogTitle: ["property", "og:title"],
  ogDescription: ["property", "og:description"],
  ogImage: ["property", "og:image"],
  ogUrl: ["property", "og:url"],
  ogType: ["property", "og:type"],
  ogSiteName: ["property", "og:site_name"],
  ogLocale: ["property", "og:locale"],
  articlePublishedTime: ["property", "article:published_time"],
  articleModifiedTime: ["property", "article:modified_time"],
  articleExpirationTime: ["property", "article:expiration_time"],
  articleAuthor: ["property", "article:author"],
  articleSection: ["property", "article:section"],
  articleTag: ["property", "article:tag"],
  twitterCard: ["name", "twitter:card"],
  twitterTitle: ["name", "twitter:title"],
  twitterDescription: ["name", "twitter:description"],
  twitterImage: ["name", "twitter:image"],
  twitterSite: ["name", "twitter:site"],
  twitterCreator: ["name", "twitter:creator"],
  googleSiteVerification: ["name", "google-site-verification"],
  yandexVerification: ["name", "yandex-verification"],
  bingVerification: ["name", "msvalidate.01"],
  appleMobileWebAppCapable: ["name", "apple-mobile-web-app-capable"],
  appleMobileWebAppTitle: ["name", "apple-mobile-web-app-title"],
  appleMobileWebAppStatusBarStyle: ["name", "apple-mobile-web-app-status-bar-style"],
  alIosUrl: ["property", "al:ios:url"],
  alIosAppStoreId: ["property", "al:ios:app_store_id"],
  alIosAppName: ["property", "al:ios:app_name"],
  alAndroidUrl: ["property", "al:android:url"],
  alAndroidPackage: ["property", "al:android:package"],
  alAndroidAppName: ["property", "al:android:app_name"],
} as const satisfies Record<Exclude<keyof SeoMetaInput, "title" | "titleTemplate">, readonly [string, string]>

const OG_IMAGE_PARTS = [
  ["url", "og:image"],
  ["secureUrl", "og:image:secure_url"],
  ["type", "og:image:type"],
  ["width", "og:image:width"],
  ["height", "og:image:height"],
  ["alt", "og:image:alt"],
] as const

const warnedSeoKeys = new Set<string>()

function warnUnknownSeoKeys(input: SeoMetaInput): void {
  for (const key of Object.keys(input)) {
    if (key === "title" || key === "titleTemplate" || Object.hasOwn(SEO_META_KEYS, key)) continue
    if (warnedSeoKeys.has(key)) continue
    warnedSeoKeys.add(key)
    const part = OG_IMAGE_PARTS.find(([field]) => key === "ogImage" + field[0]!.toUpperCase() + field.slice(1))
    const hint = part
      ? part[0] === "url"
        ? "write ogImage instead"
        : `write ogImage: { url, ${part[0]} }`
      : key === "twitterImageAlt"
        ? "write twitterImage: { url, alt }"
        : "write custom meta tags with useHead"
    logClient("warn", `[hamur] ${diagnostic(HAMUR_W3086, { key, hint })}`)
  }
}

export function seoMetaToHead(input: SeoMetaInput): HeadInput {
  if ((import.meta as { dev?: boolean }).dev) warnUnknownSeoKeys(input)
  const head: HeadInput = {}
  if (input.title !== undefined) head.title = input.title
  if (input.titleTemplate !== undefined) head.titleTemplate = input.titleTemplate
  const meta: Attrs[] = []
  for (const [flat, [attr, name]] of Object.entries(SEO_META_KEYS)) {
    const value = input[flat as keyof typeof SEO_META_KEYS]
    if (value === undefined) continue
    if (flat === "themeColor" && typeof value !== "string") {
      for (const { media, color } of value as Array<{ media: string; color: string }>)
        meta.push({ name, media, content: color })
    } else if (flat === "ogImage" && typeof value !== "string") {
      for (const image of Array.isArray(value) ? (value as OgImage[]) : [value as OgImage]) {
        for (const [field, tag] of OG_IMAGE_PARTS) {
          if (image[field] !== undefined) meta.push({ property: tag, content: String(image[field]) })
        }
      }
    } else if (flat === "twitterImage" && typeof value !== "string") {
      const { url, alt } = value as { url: string; alt?: string }
      meta.push({ name, content: url })
      if (alt !== undefined) meta.push({ name: "twitter:image:alt", content: alt })
    } else if (Array.isArray(value)) {
      for (const item of value as string[]) meta.push({ [attr]: name, content: item })
    } else if (typeof value === "boolean") {
      meta.push({ [attr]: name, content: value ? "yes" : "no" })
    } else meta.push({ [attr]: name, content: value as string })
  }
  if (meta.length) head.meta = meta
  return head
}

/** What `useHeadSafe` takes; `sanitizeHead` still checks it, since the input it exists for is not typed. */
export interface HeadSafeInput {
  title?: string
  titleTemplate?: string
  meta?: Array<{ name?: string; property?: string; content?: string; media?: string; tagPriority?: TagPriority }>
  link?: Array<
    {
      rel: string
      href: string
      hreflang?: string
      media?: string
      sizes?: string
      type?: string
      title?: string
    } & Omit<BodyOk, "key">
  >
  script?: Array<{ type: "application/json" | "application/ld+json"; innerHTML?: string } & Omit<BodyOk, "key">>
  jsonLd?: JsonLdThing | JsonLdGraph | Array<JsonLdThing | JsonLdGraph>
  htmlAttrs?: { class?: string; lang?: string; dir?: string }
  bodyAttrs?: { class?: string }
}

const SAFE_REL = new Set([
  "alternate",
  "author",
  "help",
  "icon",
  "apple-touch-icon",
  "license",
  "me",
  "next",
  "prev",
  "search",
])
const SAFE_SCRIPT_TYPES = new Set(["application/json", "application/ld+json"])
const SAFE_ATTRS = {
  htmlAttrs: new Set(["class", "lang", "dir"]),
  bodyAttrs: new Set(["class"]),
  meta: new Set(["name", "property", "content", "media"]),
  link: new Set(["rel", "href", "hreflang", "media", "sizes", "type", "title"]),
  script: new Set(["type", "innerHTML"]),
}
const SAFE_OPTIONS: Record<string, ReadonlySet<unknown>> = {
  tagPriority: new Set(["critical", "high", "low"]),
  tagPosition: new Set(["head", "bodyOpen", "bodyClose"]),
}

const droppedLines = new Set<string>()

function drop(where: string, reason: string): void {
  if (!(import.meta as { dev?: boolean }).dev) return
  const line = `[hamur] ${diagnostic(HAMUR_W3006, { where, reason })}`
  if (droppedLines.has(line)) return
  if (droppedLines.size >= 256) droppedLines.clear()
  droppedLines.add(line)
  logClient("warn", line)
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)
const label = (name: string) => (/^[A-Za-z_$][\w$]*$/.test(name) ? name : JSON.stringify(name))
// Null-prototype objects: a key added to Object.prototype elsewhere cannot appear in the sanitized input.
const bare = <T>(): T => Object.create(null) as T

/** The scheme of `url` as the URL Standard reads it (C0 controls and spaces trimmed, tabs and newlines removed), lower-cased with its colon. */
function urlScheme(url: string): string | undefined {
  const cleaned = url.replace(/^[\u0000- ]+|[\u0000- ]+$/g, "").replace(/[\t\n\r]/g, "")
  return /^[a-zA-Z][a-zA-Z\d+.-]*:/.exec(cleaned)?.[0].toLowerCase()
}

function safeAttrs(
  where: string,
  input: unknown,
  allowed: ReadonlySet<string>,
  options: readonly string[],
): Record<string, string> | undefined {
  if (!isRecord(input)) {
    drop(where, "not an object")
    return undefined
  }
  const out = bare<Record<string, string>>()
  for (const name of Object.keys(input)) {
    const value = input[name]
    const at = `${where}[${JSON.stringify(name)}]`
    if (options.includes(name)) {
      if (SAFE_OPTIONS[name]!.has(value)) out[name] = value as string
      else drop(at, "not an allowed value")
    } else if (!allowed.has(name)) drop(at, "not an allowed attribute")
    else if (typeof value !== "string") drop(at, "not a string")
    else out[name] = value
  }
  return out
}

function safeList(
  name: "meta" | "link" | "script",
  input: unknown,
  keep: (where: string, item: unknown) => Record<string, string> | undefined,
): Array<Record<string, string>> | undefined {
  if (!Array.isArray(input)) {
    drop(name, "not a list")
    return undefined
  }
  const out: Array<Record<string, string>> = []
  input.forEach((item, index) => {
    const tag = keep(`${name}[${index}]`, item)
    if (tag) out.push(tag)
  })
  return out
}

function safeMeta(where: string, item: unknown): Record<string, string> | undefined {
  const tag = safeAttrs(where, item, SAFE_ATTRS.meta, ["tagPriority"])
  if (tag && tag.name === undefined && tag.property === undefined) {
    drop(where, "no name or property")
    return undefined
  }
  return tag
}

function safeLink(where: string, item: unknown): Record<string, string> | undefined {
  const tag = safeAttrs(where, item, SAFE_ATTRS.link, ["tagPriority", "tagPosition"])
  if (!tag) return undefined
  if (tag.rel === undefined) return void drop(where, "no rel")
  const tokens = tag.rel
    .toLowerCase()
    .split(/[\t\n\f\r ]+/)
    .filter(Boolean)
  const refused = tokens.length ? tokens.find((token) => !SAFE_REL.has(token)) : tag.rel
  if (refused !== undefined) return void drop(where, `rel ${JSON.stringify(refused)} is not allowed`)
  if (tag.href === undefined) return void drop(where, "no href")
  const scheme = urlScheme(tag.href)
  if (scheme !== undefined && scheme !== "http:" && scheme !== "https:")
    return void drop(`${where}.href`, `the scheme ${JSON.stringify(scheme)} is not http: or https:`)
  return tag
}

function safeScript(where: string, item: unknown): Record<string, string> | undefined {
  const tag = safeAttrs(where, item, SAFE_ATTRS.script, ["tagPriority", "tagPosition"])
  if (!tag) return undefined
  const type = tag.type?.trim().toLowerCase()
  if (type === undefined || !SAFE_SCRIPT_TYPES.has(type)) {
    return void drop(
      where,
      tag.type === undefined
        ? "no type: only application/json or application/ld+json"
        : `type ${JSON.stringify(tag.type)} is not application/json or application/ld+json`,
    )
  }
  tag.type = type
  return tag
}

/**
 * The part of `input` that cannot run script, load a stylesheet, redirect or move the page's URLs; anything not on
 * the list is dropped, with one `[hamur] useHeadSafe dropped …` line per drop in `hamur dev`.
 */
export function sanitizeHead(input: unknown): HeadInput {
  const out = bare<HeadInput>()
  if (!isRecord(input)) {
    drop("input", "not an object")
    return out
  }
  for (const key of Object.keys(input)) {
    const value = input[key]
    switch (key) {
      case "title":
        if (typeof value === "string") out.title = value
        else drop(key, "not a string")
        break
      case "titleTemplate":
        if (typeof value === "string") out.titleTemplate = value
        else drop(key, "not a string")
        break
      case "htmlAttrs": {
        const attrs = safeAttrs("htmlAttrs", value, SAFE_ATTRS.htmlAttrs, [])
        if (attrs) out.htmlAttrs = attrs
        break
      }
      case "bodyAttrs": {
        const attrs = safeAttrs("bodyAttrs", value, SAFE_ATTRS.bodyAttrs, [])
        if (attrs) out.bodyAttrs = attrs
        break
      }
      case "meta": {
        const tags = safeList("meta", value, safeMeta)
        if (tags) out.meta = tags as HeadInput["meta"]
        break
      }
      case "link": {
        const tags = safeList("link", value, safeLink)
        if (tags) out.link = tags as HeadInput["link"]
        break
      }
      case "script": {
        const tags = safeList("script", value, safeScript)
        if (tags) out.script = tags as HeadInput["script"]
        break
      }
      case "jsonLd":
        if (isRecord(value) || (Array.isArray(value) && value.every(isRecord)))
          out.jsonLd = value as HeadInput["jsonLd"]
        else drop(key, "not an object or a list of objects")
        break
      default:
        drop(label(key), "not allowed")
    }
  }
  return out
}
