import { sanitizeSvg, type SvgNode, type SvgStyle, type SvgValue } from "hamur/adapter"
import type { IconName } from "./name.ts"
import type { IconCustomize, IconifyAlias, IconifyIcon, IconifyJSON, IconMode, IconRuntimeOptions } from "./types.ts"

export const SVG_NAMESPACE = "http://www.w3.org/2000/svg"

/** An icon with its aliases resolved and its rotation and flips written into the body. */
export interface IconData {
  body: string
  left: number
  top: number
  width: number
  height: number
}

interface Box {
  left: number
  top: number
  width: number
  height: number
}

/** Iconify's alias rules: size and offsets of the nearer alias win, quarter turns add up and flips cancel in pairs. */
export function resolveIcon(collection: IconifyJSON, name: string): IconData | undefined {
  const chain: IconifyAlias[] = []
  const seen = new Set<string>()
  let current = name
  while (!Object.hasOwn(collection.icons, current)) {
    const alias =
      collection.aliases && Object.hasOwn(collection.aliases, current) ? collection.aliases[current] : undefined
    if (!alias || seen.has(current)) return undefined
    seen.add(current)
    chain.push(alias)
    current = alias.parent
  }
  const icon = collection.icons[current]!
  if (typeof icon.body !== "string") return undefined
  const box: Box = {
    left: icon.left ?? collection.left ?? 0,
    top: icon.top ?? collection.top ?? 0,
    width: icon.width ?? collection.width ?? 16,
    height: icon.height ?? collection.height ?? 16,
  }
  let rotate = icon.rotate ?? 0
  let hFlip = icon.hFlip === true
  let vFlip = icon.vFlip === true
  for (const alias of chain.reverse()) {
    if (alias.left !== undefined) box.left = alias.left
    if (alias.top !== undefined) box.top = alias.top
    if (alias.width !== undefined) box.width = alias.width
    if (alias.height !== undefined) box.height = alias.height
    rotate += alias.rotate ?? 0
    if (alias.hFlip) hFlip = !hFlip
    if (alias.vFlip) vFlip = !vFlip
  }
  return transform(icon.body, box, rotate, hFlip, vFlip)
}

/** The Iconify JSON entry of a resolved icon, as the payload and the client bundle hold it. */
export const payloadIcon = (data: IconData): IconifyIcon => ({
  body: data.body,
  width: data.width,
  height: data.height,
  ...(data.left ? { left: data.left } : {}),
  ...(data.top ? { top: data.top } : {}),
})

function transform(body: string, box: Box, rotate: number, hFlip: boolean, vFlip: boolean): IconData {
  const steps: string[] = []
  let turns = rotate
  if (hFlip && vFlip) turns += 2
  else if (hFlip || vFlip) {
    steps.push(
      hFlip
        ? `translate(${box.width + box.left} ${-box.top || 0})`
        : `translate(${-box.left || 0} ${box.height + box.top})`,
      hFlip ? "scale(-1 1)" : "scale(1 -1)",
    )
    box.left = 0
    box.top = 0
  }
  turns = ((turns % 4) + 4) % 4
  if (turns === 1) {
    const center = box.height / 2 + box.top
    steps.unshift(`rotate(90 ${center} ${center})`)
  } else if (turns === 2) {
    steps.unshift(`rotate(180 ${box.width / 2 + box.left} ${box.height / 2 + box.top})`)
  } else if (turns === 3) {
    const center = box.width / 2 + box.left
    steps.unshift(`rotate(-90 ${center} ${center})`)
  }
  if (turns % 2 === 1) {
    ;[box.left, box.top] = [box.top, box.left]
    ;[box.width, box.height] = [box.height, box.width]
  }
  return { body: steps.length ? `<g transform="${steps.join(" ")}">${body}</g>` : body, ...box }
}

const SANITIZED_LIMIT = 500
const sanitized = new Map<string, SvgNode[]>()

/** The body read once by the shared sanitiser; a body it cannot parse draws nothing. */
export function iconNodes(body: string): SvgNode[] {
  let nodes = sanitized.get(body)
  if (nodes === undefined) {
    try {
      nodes = sanitizeSvg(body, "icon")
    } catch {
      nodes = []
    }
    if (sanitized.size >= SANITIZED_LIMIT) sanitized.delete(sanitized.keys().next().value!)
  } else sanitized.delete(body)
  sanitized.set(body, nodes)
  return nodes
}

/** A value with each `{ id }` part written `<uid>-<id>`, so two icons on a page never share an id. */
export function svgValue(value: SvgValue, uid: string): string {
  return typeof value === "string"
    ? value
    : value.map((part) => (typeof part === "string" ? part : `${uid}-${part.id}`)).join("")
}

/** An element's attributes as strings, its `style` list written in as one `name:value;…` value. */
export function svgAttributes(
  node: { attrs: Record<string, SvgValue>; style?: SvgStyle },
  uid: string,
): Record<string, string> {
  const attrs: Record<string, string> = {}
  for (const [name, value] of Object.entries(node.attrs)) attrs[name] = svgValue(value, uid)
  if (node.style)
    attrs.style = node.style.map((declaration) => `${declaration.name}:${svgValue(declaration.value, uid)}`).join(";")
  return attrs
}

const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }

export const escapeHtml = (text: string): string => text.replace(/[&<>"]/g, (char) => ESCAPES[char]!)

const ATTRIBUTE_NAME = /^[^\s"'<>/=]+$/

/** Attributes as markup; a name HTML cannot hold as one attribute name is left out. */
export const attributesMarkup = (attrs: Record<string, string>): string =>
  Object.entries(attrs)
    .filter(([name]) => ATTRIBUTE_NAME.test(name))
    .map(([name, value]) => ` ${name}="${escapeHtml(value)}"`)
    .join("")

/** The nodes as markup, for html and for the data URL of a CSS rule; never a parser's input in the page. */
export function svgMarkup(nodes: SvgNode[], uid: string): string {
  let out = ""
  for (const node of nodes) {
    if (typeof node === "string" || Array.isArray(node)) out += escapeHtml(svgValue(node, uid))
    else
      out += `<${node.tag}${attributesMarkup(svgAttributes(node, uid))}>${svgMarkup(node.children, uid)}</${node.tag}>`
  }
  return out
}

const CSS_LENGTH = /^\d*\.?\d+(px|em|rem|ex|ch|vw|vh|vmin|vmax|%|pt|cm|mm|in|pc|q)?$/i

/** A `size` an icon can use: a finite number of pixels or a CSS length; anything else would write into `style`. */
export const validSize = (size: string | number): boolean =>
  typeof size === "number" ? Number.isFinite(size) && size >= 0 : CSS_LENGTH.test(size)

/** `size` as an attribute and as a CSS length: a number is CSS pixels, an invalid size `1em`. */
export function iconSize(size: string | number | undefined): { attribute: string; css: string } {
  if (size === undefined || !validSize(size)) return { attribute: "1em", css: "1em" }
  return typeof size === "number" ? { attribute: String(size), css: `${size}px` } : { attribute: size, css: size }
}

/** The CSS-mode class: `<cssSelectorPrefix><prefix>:<name>`. */
export const iconClass = (name: IconName, selectorPrefix: string): string =>
  `${selectorPrefix}${name.prefix}:${name.name}`

/** One rule, a mask painted in `currentColor` for a body that uses it, else the icon's own colours as a background. */
export function iconRule(className: string, data: IconData, nodes: SvgNode[], where: boolean): string {
  const markup = svgMarkup(nodes, "i")
  const svg = `<svg xmlns="${SVG_NAMESPACE}" viewBox="${data.left} ${data.top} ${data.width} ${data.height}" width="${data.width}" height="${data.height}">${markup}</svg>`
  const selector = `.${className.replaceAll(":", "\\:")}`
  const paint = /currentcolor/i.test(markup)
    ? "background-color: currentColor; -webkit-mask: var(--svg) no-repeat center / 100% 100%; mask: var(--svg) no-repeat center / 100% 100%;"
    : "background: var(--svg) no-repeat center / 100% 100%;"
  return `${where ? `:where(${selector})` : selector} { display: inline-block; width: 1em; height: 1em; ${paint} --svg: url("data:image/svg+xml,${encodeURIComponent(svg)}"); }`
}

/** The text of `<style>` for every rule recorded, in `@layer <cssLayer>` when set. */
export function iconStyle(rules: Iterable<string>, layer: string | undefined): string {
  const text = [...rules].join("\n")
  return layer === undefined ? text : `@layer ${layer} {\n${text}\n}`
}

export interface IconViewInput {
  name: string
  size?: string | number
  mode?: IconMode
  title?: string
  customize?: IconCustomize
  class?: string
  /** The props give `aria-label` or `aria-labelledby`. */
  labelled?: boolean
}

export type IconView =
  | { mode: "svg"; attrs: Record<string, string>; title?: string; nodes: SvgNode[] }
  | { mode: "css"; attrs: Record<string, string>; rule?: { className: string; text: string } }

/** What one `Icon` draws, for every library alike; `found` is undefined for a name no source has. */
export function iconView(
  input: IconViewInput,
  name: IconName | undefined,
  found: IconData | undefined,
  options: IconRuntimeOptions,
): IconView {
  const size = iconSize(input.size)
  const extra = input.class || undefined
  const title = input.title
  if ((input.mode ?? "svg") === "css") {
    const className = name ? iconClass(name, options.cssSelectorPrefix) : undefined
    const attrs: Record<string, string> = {}
    if (className || extra) attrs.class = [className, extra].filter(Boolean).join(" ")
    attrs.role = "img"
    if (title !== undefined) attrs["aria-label"] = title
    else if (!input.labelled) attrs["aria-hidden"] = "true"
    if (!found || !name || !className)
      return { mode: "css", attrs: { ...attrs, style: `display:inline-block;width:${size.css};height:${size.css}` } }
    if (size.css !== "1em") attrs.style = `width:${size.css};height:${size.css}`
    const body = input.customize ? input.customize(found.body, name.name, name.prefix) : found.body
    return {
      mode: "css",
      attrs,
      rule: { className, text: iconRule(className, found, iconNodes(body), options.cssWherePseudo) },
    }
  }
  const attrs: Record<string, string> = { xmlns: SVG_NAMESPACE }
  if (found) attrs.viewBox = `${found.left} ${found.top} ${found.width} ${found.height}`
  attrs.width = size.attribute
  attrs.height = size.attribute
  if (title !== undefined || input.labelled) attrs.role = "img"
  else attrs["aria-hidden"] = "true"
  attrs.focusable = "false"
  attrs["data-hamur-icon"] = name ? `${name.prefix}:${name.name}` : input.name
  if (extra) attrs.class = extra
  if (!found || !name) return { mode: "svg", attrs, nodes: [] }
  const body = input.customize ? input.customize(found.body, name.name, name.prefix) : found.body
  return { mode: "svg", attrs, ...(title === undefined ? {} : { title }), nodes: iconNodes(body) }
}
