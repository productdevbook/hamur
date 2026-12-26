const INERT = /<(script|style)\b[\s\S]*?<\/\1\s*>|<!--[\s\S]*?-->/gi
const TAG = /<(\/?)([a-zA-Z][^\s>/]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g
const ATTRIBUTE = /([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g
const OPEN_TAG = /^<(?:"[^"]*"|'[^']*'|[^>"'])*>/
const SRCSET = /[\s,]*(\S*[^\s,])(?:,+(?=\s|$)|\s+[^,]*|$)/g
/** The types a browser runs as a classic script; any other is a module, an import map or data. */
const CLASSIC_SCRIPT = /^(?:$|(?:text|application)\/(?:x-)?(?:java|ecma|j|live)script)/i
const NAMED: Record<string, string> = { amp: "&", quot: '"', lt: "<", gt: ">", apos: "'", nbsp: " " }

export type AssetKind = "script" | "stylesheet" | "image" | "font"

export interface PageImage {
  src: string
  width: string | undefined
  height: string | undefined
  style: string
  srcset: boolean
  lazy: boolean
  /** Inside a `<nav>` or a `<footer>`. */
  chrome: boolean
  picture: Picture | undefined
}

/** What the `<source>` elements of an image's `<picture>` offer. */
interface Picture {
  srcset: boolean
  /** One of them is WebP or AVIF. */
  modern: boolean
}

export interface Page {
  path: string
  title: string
  description: string | undefined
  lang: boolean
  canonical: boolean
  noindex: boolean
  redirect: boolean
  missingAlt: string[]
  h1: number
  /** Every `<img>` but a `data:` one, in document order. */
  images: PageImage[]
  /** What the page's media, scripts, stylesheets and preloads name. */
  named: string[]
  /** What the page loads as a script, a stylesheet, an image or a font. */
  assets: Array<{ url: string; kind: AssetKind }>
  blockingScripts: string[]
  blockingStyles: string[]
}

export const decode = (text: string): string =>
  text.replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi, (whole, hex?: string, dec?: string, name?: string) => {
    if (name) return NAMED[name.toLowerCase()] ?? whole
    const code = Number.parseInt((hex ?? dec)!, hex ? 16 : 10)
    return code >= 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole
  })

function attributes(source: string): Map<string, string> {
  const found = new Map<string, string>()
  for (const [, name, quoted, single, bare] of source.matchAll(ATTRIBUTE)) {
    const key = name!.toLowerCase()
    if (!found.has(key)) found.set(key, decode(quoted ?? single ?? bare ?? ""))
  }
  return found
}

/** A comment as spaces, a script or a style with its text as spaces, so every index stays. */
function blank(match: string): string {
  const open = match.startsWith("<!--") ? "" : (OPEN_TAG.exec(match)?.[0] ?? "")
  const close = open === "" ? "" : match.slice(match.lastIndexOf("</"))
  const between = match.length - open.length - close.length
  return between < 0 ? " ".repeat(match.length) : open + " ".repeat(between) + close
}

const words = (value: string | undefined): string[] => (value ?? "").toLowerCase().split(/\s+/).filter(Boolean)

/** What one page's HTML says of the document and of what it loads; what `<template>` holds is not of the page, and what `<noscript>` holds loads nothing. */
export function scan(path: string, html: string): Page {
  const source = html.replace(INERT, blank)
  const page: Page = {
    path,
    title: "",
    description: undefined,
    lang: false,
    canonical: false,
    noindex: false,
    redirect: false,
    missingAlt: [],
    h1: 0,
    images: [],
    named: [],
    assets: [],
    blockingScripts: [],
    blockingStyles: [],
  }
  const headEnd = source.search(/<\/head\s*>/i)
  const bodyStart = source.search(/<body[\s>]/i)
  const beforeBody = (at: number) => (headEnd === -1 || at < headEnd) && (bodyStart === -1 || at < bodyStart)
  const depth = { noscript: 0, template: 0, nav: 0, footer: 0 }
  let picture: Picture | undefined
  let titleSeen = false
  for (const match of source.matchAll(TAG)) {
    const at = match.index!
    const name = match[2]!.toLowerCase()
    const closes = match[1] !== ""
    if (Object.hasOwn(depth, name)) {
      const key = name as keyof typeof depth
      depth[key] = Math.max(0, depth[key] + (closes ? -1 : 1))
    } else if (name === "picture") picture = closes ? undefined : { srcset: false, modern: false }
    if (closes || depth.template > 0) continue
    const attrs = attributes(match[3]!)
    if (name === "html") page.lang = (attrs.get("lang") ?? "").trim() !== ""
    else if (name === "h1") page.h1++
    else if (name === "img") {
      if (!attrs.has("alt")) page.missingAlt.push(attrs.get("src") ?? "")
    } else if (name === "link") {
      if (words(attrs.get("rel")).includes("canonical")) page.canonical = true
    } else if (name === "meta") {
      const meta = (attrs.get("name") ?? "").toLowerCase()
      const content = attrs.get("content") ?? ""
      if (meta === "description" && page.description === undefined) page.description = content.trim()
      else if ((meta === "robots" || meta === "googlebot") && /\bnoindex\b/i.test(content)) page.noindex = true
      else if ((attrs.get("http-equiv") ?? "").toLowerCase() === "refresh") page.redirect = true
    } else if (name === "title" && !titleSeen && (headEnd === -1 || at < headEnd)) {
      titleSeen = true
      const end = source.slice(at + match[0].length).search(/<\/title\s*>/i)
      if (end !== -1) page.title = decode(source.slice(at + match[0].length, at + match[0].length + end)).trim()
    }
    if (depth.noscript === 0)
      load(page, name, attrs, { head: beforeBody(at), chrome: depth.nav > 0 || depth.footer > 0, picture })
  }
  return page
}

interface Place {
  head: boolean
  chrome: boolean
  picture: Picture | undefined
}

/** Adds what an element makes the browser load. */
function load(page: Page, name: string, attrs: Map<string, string>, { head, chrome, picture }: Place): void {
  const url = (attribute: string): string => {
    const value = (attrs.get(attribute) ?? "").trim()
    return /^data:/i.test(value) ? "" : value
  }
  const src = url("src")
  const add = (value: string, kind?: AssetKind) => {
    if (value === "") return
    page.named.push(value)
    if (kind) page.assets.push({ url: value, kind })
  }
  const addCandidates = () => {
    for (const [, candidate] of (attrs.get("srcset") ?? "").matchAll(SRCSET))
      if (!/^data:/i.test(candidate!)) add(candidate!, "image")
  }
  if (name === "img") {
    addCandidates()
    if (src === "" && attrs.has("src") && attrs.get("src")!.trim() !== "") return
    add(src, "image")
    page.images.push({
      src,
      width: attrs.get("width"),
      height: attrs.get("height"),
      style: attrs.get("style") ?? "",
      srcset: attrs.has("srcset"),
      lazy: attrs.get("loading")?.trim().toLowerCase() === "lazy",
      chrome,
      picture,
    })
  } else if (name === "source") {
    add(src)
    addCandidates()
    if (picture) {
      picture.srcset ||= attrs.has("srcset")
      picture.modern ||= /^image\/(?:webp|avif)$/i.test((attrs.get("type") ?? "").trim())
    }
  } else if (name === "video") {
    add(src)
    add(url("poster"))
  } else if (name === "audio") add(src)
  else if (name === "script") {
    if (src === "") return
    add(src, "script")
    const blocks = !attrs.has("async") && !attrs.has("defer") && !attrs.has("nomodule")
    if (head && blocks && CLASSIC_SCRIPT.test((attrs.get("type") ?? "").trim())) page.blockingScripts.push(src)
  } else if (name === "link") {
    const rel = words(attrs.get("rel"))
    const href = url("href")
    if (rel.includes("stylesheet")) {
      add(href, "stylesheet")
      const print = (attrs.get("media") ?? "").trim().toLowerCase() === "print"
      if (head && href !== "" && !print && !rel.includes("alternate")) page.blockingStyles.push(href)
    } else if (rel.includes("preload"))
      add(href, (attrs.get("as") ?? "").trim().toLowerCase() === "font" ? "font" : undefined)
    else if (rel.includes("modulepreload")) add(href)
  }
}
