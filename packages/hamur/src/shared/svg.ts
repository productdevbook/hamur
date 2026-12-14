import type { SvgNode, SvgStyle, SvgValue } from "../adapter/types.ts"
import { cssValue, styleAttribute } from "./svg-css.ts"
import { DiagnosticError } from "./diagnostic-link.ts"
import { HAMUR_E1475 } from "./diagnostics/build/HAMUR_E1475.ts"
import { HAMUR_E1476 } from "./diagnostics/build/HAMUR_E1476.ts"

export interface SvgTree {
  tag: string
  attrs: Array<[string, string]>
  children: Array<SvgTree | string>
}

/** SVG 2's elements without `script`, `foreignObject` and `style`; a case variant such as `SCRIPT` is not in it, as an HTML parser would read it as `script`. */
const ELEMENTS = new Set([
  "a",
  "animate",
  "animateMotion",
  "animateTransform",
  "circle",
  "clipPath",
  "defs",
  "desc",
  "ellipse",
  "feBlend",
  "feColorMatrix",
  "feComponentTransfer",
  "feComposite",
  "feConvolveMatrix",
  "feDiffuseLighting",
  "feDisplacementMap",
  "feDistantLight",
  "feDropShadow",
  "feFlood",
  "feFuncA",
  "feFuncB",
  "feFuncG",
  "feFuncR",
  "feGaussianBlur",
  "feImage",
  "feMerge",
  "feMergeNode",
  "feMorphology",
  "feOffset",
  "fePointLight",
  "feSpecularLighting",
  "feSpotLight",
  "feTile",
  "feTurbulence",
  "filter",
  "g",
  "image",
  "line",
  "linearGradient",
  "marker",
  "mask",
  "mpath",
  "path",
  "pattern",
  "polygon",
  "polyline",
  "radialGradient",
  "rect",
  "set",
  "stop",
  "svg",
  "switch",
  "symbol",
  "text",
  "textPath",
  "title",
  "tspan",
  "use",
  "view",
])
const ANIMATIONS = new Set(["animate", "animateMotion", "animateTransform", "set"])
const TEXT_ELEMENTS = new Set(["text", "tspan", "textPath", "title", "desc"])
/** SVG's presentation attributes, each a CSS value. */
const PRESENTATION = [
  "alignment-baseline",
  "baseline-shift",
  "clip",
  "clip-path",
  "clip-rule",
  "color",
  "color-interpolation",
  "color-interpolation-filters",
  "color-profile",
  "color-rendering",
  "cursor",
  "direction",
  "display",
  "dominant-baseline",
  "enable-background",
  "fill",
  "fill-opacity",
  "fill-rule",
  "filter",
  "flood-color",
  "flood-opacity",
  "font",
  "font-family",
  "font-size",
  "font-size-adjust",
  "font-stretch",
  "font-style",
  "font-variant",
  "font-weight",
  "glyph-orientation-horizontal",
  "glyph-orientation-vertical",
  "image-rendering",
  "kerning",
  "letter-spacing",
  "lighting-color",
  "marker",
  "marker-end",
  "marker-mid",
  "marker-start",
  "mask",
  "mask-type",
  "opacity",
  "overflow",
  "paint-order",
  "pointer-events",
  "shape-rendering",
  "stop-color",
  "stop-opacity",
  "stroke",
  "stroke-dasharray",
  "stroke-dashoffset",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-miterlimit",
  "stroke-opacity",
  "stroke-width",
  "text-anchor",
  "text-decoration",
  "text-rendering",
  "transform",
  "transform-origin",
  "unicode-bidi",
  "vector-effect",
  "visibility",
  "word-spacing",
  "writing-mode",
]
/** A list, not a filter: a DOM or framework name (`innerHTML`, `ref`, `on:click`) would be a sink in the adapter's output. */
const ATTRIBUTES = new Set([
  "id",
  "style",
  "lang",
  "tabindex",
  "role",
  "focusable",
  "xmlns",
  "xmlns:xlink",
  "href",
  "xlink:href",
  "xlink:title",
  "xml:space",
  "xml:lang",
  "x",
  "y",
  "x1",
  "x2",
  "y1",
  "y2",
  "cx",
  "cy",
  "r",
  "rx",
  "ry",
  "fx",
  "fy",
  "fr",
  "width",
  "height",
  "d",
  "points",
  "pathLength",
  "viewBox",
  "preserveAspectRatio",
  "version",
  "baseProfile",
  "zoomAndPan",
  "gradientUnits",
  "gradientTransform",
  "spreadMethod",
  "patternUnits",
  "patternContentUnits",
  "patternTransform",
  "offset",
  "markerUnits",
  "markerWidth",
  "markerHeight",
  "refX",
  "refY",
  "orient",
  "maskUnits",
  "maskContentUnits",
  "clipPathUnits",
  "filterUnits",
  "primitiveUnits",
  "in",
  "in2",
  "result",
  "stdDeviation",
  "dx",
  "dy",
  "rotate",
  "textLength",
  "lengthAdjust",
  "startOffset",
  "method",
  "spacing",
  "side",
  "path",
  "mode",
  "operator",
  "k1",
  "k2",
  "k3",
  "k4",
  "values",
  "type",
  "tableValues",
  "slope",
  "intercept",
  "amplitude",
  "exponent",
  "kernelMatrix",
  "kernelUnitLength",
  "order",
  "divisor",
  "bias",
  "targetX",
  "targetY",
  "edgeMode",
  "preserveAlpha",
  "surfaceScale",
  "diffuseConstant",
  "specularConstant",
  "specularExponent",
  "scale",
  "xChannelSelector",
  "yChannelSelector",
  "radius",
  "azimuth",
  "elevation",
  "pointsAtX",
  "pointsAtY",
  "pointsAtZ",
  "limitingConeAngle",
  "baseFrequency",
  "numOctaves",
  "seed",
  "stitchTiles",
  "attributeName",
  "attributeType",
  "begin",
  "dur",
  "end",
  "min",
  "max",
  "restart",
  "repeatCount",
  "repeatDur",
  "calcMode",
  "keyTimes",
  "keySplines",
  "keyPoints",
  "from",
  "to",
  "by",
  "additive",
  "accumulate",
  "requiredExtensions",
  "systemLanguage",
  "target",
  ...PRESENTATION,
])
/** What an animation may change: how an element looks, never what it links to, its id, its style or its handlers. */
const ANIMATION_TARGETS = new Set([
  ...PRESENTATION,
  "x",
  "y",
  "x1",
  "x2",
  "y1",
  "y2",
  "cx",
  "cy",
  "r",
  "rx",
  "ry",
  "fx",
  "fy",
  "fr",
  "width",
  "height",
  "d",
  "points",
  "pathLength",
  "viewBox",
  "offset",
  "stdDeviation",
  "dx",
  "dy",
  "rotate",
  "startOffset",
  "textLength",
  "gradientTransform",
  "patternTransform",
])
const TRANSFORMS = new Set(["transform", "gradientTransform", "patternTransform"])
const ANIMATION_VALUES = new Set(["from", "to", "by", "values"])
/** Text, a namespace or a name list, not CSS; the libraries escape them. */
const TEXT_ATTRIBUTES = new Set([
  "id",
  "lang",
  "xml:lang",
  "xml:space",
  "xmlns",
  "xmlns:xlink",
  "xlink:title",
  "systemLanguage",
  "requiredExtensions",
])
/** The root's own box: a style, transform, visible overflow or a filter, mask or clip region could lay the file over the page around it. */
const ROOT_DROPPED = new Set(["style", "transform", "transform-origin", "overflow", "filter", "mask", "clip-path"])
/** What an animation of the root may not change: the attributes the root loses, and its size. */
const ROOT_ANIMATION_DROPPED = new Set([...ROOT_DROPPED, "width", "height"])
/** An id the component can prefix and write unquoted in `url(#…)`. */
const SAFE_ID = /^[\w.-]+$/
const MAX_DEPTH = 256
const ARIA = /^aria-[a-z]+$/
/** The ARIA attributes whose value is a list of ids: each must be the file's own, or it would point the accessibility tree at the host page. */
const ARIA_REFERENCES = new Set([
  "aria-activedescendant",
  "aria-controls",
  "aria-describedby",
  "aria-details",
  "aria-errormessage",
  "aria-flowto",
  "aria-labelledby",
  "aria-owns",
])
const ENTITIES: Record<string, string> = { lt: "<", gt: ">", amp: "&", quot: '"', apos: "'" }

function decode(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|[A-Za-z]+);/g, (entity, name: string) => {
    if (name[0] !== "#") return ENTITIES[name] ?? entity
    const code = name[1] === "x" || name[1] === "X" ? Number.parseInt(name.slice(2), 16) : Number(name.slice(1))
    return code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : entity
  })
}

export function tokenizeSvg(text: string, shown: string): SvgTree {
  const root: SvgTree = { tag: "", attrs: [], children: [] }
  const stack = [root]
  const lineOf = (at: number) => text.slice(0, at).split("\n").length
  const fail = (what: string, at: number): never => {
    throw new DiagnosticError(HAMUR_E1475, { shown, what, line: lineOf(at) })
  }
  const pushText = (value: string) => stack.at(-1)!.children.push(value)
  let i = text.charCodeAt(0) === 0xfeff ? 1 : 0
  while (i < text.length) {
    const lt = text.indexOf("<", i)
    if (lt === -1) {
      pushText(decode(text.slice(i)))
      break
    }
    if (lt > i) pushText(decode(text.slice(i, lt)))
    if (text.startsWith("<!--", lt)) {
      const end = text.indexOf("-->", lt + 4)
      i = end === -1 ? fail("comment", lt) : end + 3
    } else if (text.startsWith("<![CDATA[", lt)) {
      const end = text.indexOf("]]>", lt + 9)
      if (end === -1) fail("CDATA section", lt)
      pushText(text.slice(lt + 9, end))
      i = end + 3
    } else if (text.startsWith("<?", lt)) {
      const end = text.indexOf("?>", lt + 2)
      i = end === -1 ? fail("processing instruction", lt) : end + 2
    } else if (text.startsWith("<!", lt)) {
      let depth = 0
      let at = lt + 2
      for (; at < text.length; at++) {
        const char = text[at]
        if (char === "[") depth++
        else if (char === "]") depth--
        else if (char === ">" && depth <= 0) break
      }
      i = at >= text.length ? fail("declaration", lt) : at + 1
    } else if (text[lt + 1] === "/") {
      const end = text.indexOf(">", lt)
      if (end === -1) fail("tag", lt)
      const name = text.slice(lt + 2, end).trim()
      const open = stack.findLastIndex((element) => element.tag === name)
      if (open > 0) stack.length = open
      i = end + 1
    } else {
      const name = /^[^\s/>]+/.exec(text.slice(lt + 1, lt + 257))?.[0]
      if (!name) {
        pushText("<")
        i = lt + 1
        continue
      }
      const element: SvgTree = { tag: name, attrs: [], children: [] }
      const attribute = /\s*([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/y
      let at = lt + 1 + name.length
      let closed = false
      for (;;) {
        while (at < text.length && /\s/.test(text[at]!)) at++
        if (at >= text.length) fail(`<${name}> tag`, lt)
        if (text[at] === ">") {
          at++
          break
        }
        if (text.startsWith("/>", at)) {
          at += 2
          closed = true
          break
        }
        if (text[at] === "/") {
          at++
          continue
        }
        attribute.lastIndex = at
        const found = attribute.exec(text)
        if (!found) fail(`<${name}> tag`, lt)
        // A browser keeps an attribute's first copy, so a later one must not be the one checked.
        if (!element.attrs.some(([seen]) => seen === found![1]))
          element.attrs.push([found![1]!, decode(found![2] ?? found![3] ?? found![4] ?? "")])
        at = attribute.lastIndex
      }
      stack.at(-1)!.children.push(element)
      if (!closed) {
        if (stack.length > MAX_DEPTH) throw new DiagnosticError(HAMUR_E1476, { shown, line: lineOf(lt) })
        stack.push(element)
      }
      i = at
    }
  }
  return root
}

const isHref = (name: string) => name === "href" || name === "xlink:href"

/** The URL parser's reading: C0 controls and spaces trimmed, tabs and newlines removed. Every href check and the emitted value use it. */
const normalizeHref = (value: string) =>
  value.replace(/^[\u0000-\u0020]+|[\u0000-\u0020]+$/g, "").replace(/[\t\n\r]/g, "")

function safeHref(tag: string, value: string): boolean {
  const url = value.toLowerCase()
  if (url.startsWith("#")) return true
  if (tag === "a") return url.startsWith("http:") || url.startsWith("https:")
  return tag === "image" && /^data:image\/(png|jpeg|gif|webp)[;,]/.test(url)
}

function keptAttribute(element: SvgTree, name: string, value: string, root: boolean): boolean {
  if (!ATTRIBUTES.has(name) && !ARIA.test(name)) return false
  if (root && ROOT_DROPPED.has(name)) return false
  if (name === "id") return SAFE_ID.test(value)
  if (isHref(name)) return safeHref(element.tag, value)
  if (name === "attributeName") return element.tag !== "animateMotion" && ANIMATION_TARGETS.has(value.trim())
  return true
}

/**
 * True for an animation that may change the root and would undo what the root lost: any child of the root (its href may be
 * dropped later, which makes the root its target) and any whose href is `#<root id>` as the URL parser reads it.
 */
function animatesRoot(
  element: SvgTree,
  attrs: Array<[string, string]>,
  parentIsRoot: boolean,
  rootId: string | undefined,
): boolean {
  const toRoot = rootId !== undefined && attrs.some(([name, value]) => isHref(name) && value === `#${rootId}`)
  if (!parentIsRoot && !toRoot) return false
  if (element.tag === "animateMotion") return true
  const target = attrs.find(([name]) => name === "attributeName")?.[1].trim()
  return target !== undefined && ROOT_ANIMATION_DROPPED.has(target)
}

function sanitize(
  element: SvgTree,
  root: boolean,
  parentIsRoot: boolean,
  rootId: string | undefined,
): SvgTree | undefined {
  if (!ELEMENTS.has(element.tag)) return undefined
  const attrs = element.attrs
    .map(([name, value]): [string, string] => [name, isHref(name) ? normalizeHref(value) : value])
    .filter(([name, value]) => keptAttribute(element, name, value, root))
  if (ANIMATIONS.has(element.tag)) {
    if (element.tag !== "animateMotion" && !attrs.some(([name]) => name === "attributeName")) return undefined
    if (animatesRoot(element, attrs, parentIsRoot, rootId)) return undefined
  }
  const id = root ? attrs.find(([name]) => name === "id")?.[1] : rootId
  const children: Array<SvgTree | string> = []
  for (const child of element.children) {
    if (typeof child === "string") {
      if (TEXT_ELEMENTS.has(element.tag) || child.trim() !== "") children.push(child)
    } else {
      const kept = sanitize(child, false, root, id)
      if (kept) children.push(kept)
    }
  }
  return { tag: element.tag, attrs, children }
}

function collectIds(element: SvgTree, ids: Set<string>): void {
  for (const [name, value] of element.attrs) if (name === "id" && value !== "") ids.add(value)
  for (const child of element.children) if (typeof child !== "string") collectIds(child, ids)
}

function parts(list: Array<string | { id: string }>): SvgValue {
  const merged: Array<string | { id: string }> = []
  for (const part of list) {
    if (part === "") continue
    if (typeof part === "string" && typeof merged.at(-1) === "string") merged[merged.length - 1] += part
    else merged.push(part)
  }
  return merged.some((part) => typeof part !== "string") ? merged : ((merged[0] as string | undefined) ?? "")
}

const CLOCK = String.raw`(?:(?:\d+:)?\d{2}:\d{2}(?:\.\d+)?|\d+(?:\.\d+)?(?:h|min|s|ms)?)`
const OFFSET = new RegExp(String.raw`^[+-]?\s*${CLOCK}$`)
const WALLCLOCK = /^wallclock\(\s*[\dTZ:.+ -]+\s*\)$/
/** A bare event of the animation's own element, with an optional offset. */
const EVENT = new RegExp(String.raw`^[A-Za-z]+(?:\s*[+-]\s*${CLOCK})?$`)

/**
 * A SMIL `begin` or `end` list of offsets, `indefinite`, `wallclock()` and bare events. An `id.event` or syncbase is dropped:
 * a host id would reach the page, and Blink reads the offset from a condition's first `+` or `-`, which a prefixed id holds.
 */
function timing(text: string): string | undefined {
  const list = text.split(";").map((part) => part.trim())
  const kept = list.every(
    (part) =>
      OFFSET.test(part) ||
      part === "indefinite" ||
      WALLCLOCK.test(part) ||
      (EVENT.test(part) && !/^accesskey/i.test(part)),
  )
  return kept ? list.join(";") : undefined
}

/** A reference to an id the file does not define, or that went with a dropped element, is dropped: it would reach the host page's ids. */
function value(element: SvgTree, name: string, text: string, ids: Set<string>): SvgValue | undefined {
  if (name === "id") return [{ id: text }]
  if (isHref(name)) {
    if (!text.startsWith("#")) return text
    return ids.has(text.slice(1)) ? ["#", { id: text.slice(1) }] : undefined
  }
  if (name === "begin" || name === "end") return timing(text)
  if (ARIA_REFERENCES.has(name)) {
    const kept = text.split(/\s+/).filter((token) => ids.has(token))
    return kept.length
      ? parts(kept.flatMap((token, index) => (index ? [" ", { id: token }] : [{ id: token }])))
      : undefined
  }
  if (ARIA.test(name) || TEXT_ATTRIBUTES.has(name)) return text
  const target = ANIMATION_VALUES.has(name)
    ? element.attrs.find(([attribute]) => attribute === "attributeName")?.[1].trim()
    : undefined
  const css = cssValue(text, ids, TRANSFORMS.has(name) || (target !== undefined && TRANSFORMS.has(target)))
  return css && parts(css)
}

export type SvgElement = Exclude<SvgNode, SvgValue>

function toNode(element: SvgTree, ids: Set<string>): SvgElement {
  const attrs: Record<string, SvgValue> = {}
  let style: SvgStyle = []
  for (const [name, text] of element.attrs) {
    if (name === "style") {
      style = styleAttribute(text, ids).map((declaration) => ({
        name: declaration.name,
        value: parts(declaration.value),
      }))
      continue
    }
    const kept = value(element, name, text, ids)
    if (kept !== undefined && kept !== "") attrs[name] = kept
  }
  const children = element.children.map((child) => (typeof child === "string" ? child : toNode(child, ids)))
  return style.length ? { tag: element.tag, attrs, style, children } : { tag: element.tag, attrs, children }
}

/** The tree stage: `top` sanitised as an `<svg>` root, its ids collected, then written as nodes. */
export function sanitizeSvgRoot(top: SvgTree): SvgElement {
  const root = sanitize(top, true, false, undefined)!
  const ids = new Set<string>()
  collectIds(root, ids)
  return toNode(root, ids)
}

/** The text read as the children of an `<svg>` root (an icon's body) and sanitised as `?component` reads a file. */
export function sanitizeSvg(text: string, shown = "svg"): SvgNode[] {
  return sanitizeSvgRoot({ tag: "svg", attrs: [], children: tokenizeSvg(text, shown).children }).children
}
