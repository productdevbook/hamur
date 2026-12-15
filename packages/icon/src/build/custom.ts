import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative, sep } from "node:path"
import { sanitizeSvg, type SvgNode, type SvgValue } from "hamur/adapter"
import { NAME_PATTERN } from "../name.ts"
import type { ResolvedIconOptions } from "../options.ts"
import { svgMarkup } from "../render.ts"
import type { IconifyIcon, IconifyJSON } from "../types.ts"
import { DiagnosticError } from "hamur/kit"
import { HAMUR_E5906 } from "../diagnostics/HAMUR_E5906.ts"
import { HAMUR_E5905 } from "../diagnostics/HAMUR_E5905.ts"
import { HAMUR_E5907 } from "../diagnostics/HAMUR_E5907.ts"

type CustomCollection = ResolvedIconOptions["customCollections"][number]

const SVG_FILE = /\.svg$/i
const DEFAULT_SIZE = 24
/** What the file's `<svg>` paints with; kept on a `<g>` around the body, as the body alone has lost the root. */
const PAINT = new Set([
  "fill",
  "fill-opacity",
  "fill-rule",
  "clip-rule",
  "stroke",
  "stroke-width",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-miterlimit",
  "stroke-dasharray",
  "stroke-dashoffset",
  "stroke-opacity",
])

const text = (value: SvgValue): string =>
  typeof value === "string" ? value : value.map((part) => (typeof part === "string" ? part : part.id)).join("")

/** The sanitiser's `{ id }` parts written as the ids themselves: an icon's body is stored with the ids it had, and `Icon` prefixes them per use. */
function plain(nodes: SvgNode[]): SvgNode[] {
  return nodes.map((node): SvgNode => {
    if (typeof node === "string" || Array.isArray(node)) return text(node)
    return {
      tag: node.tag,
      attrs: Object.fromEntries(Object.entries(node.attrs).map(([name, value]) => [name, text(value)])),
      ...(node.style
        ? { style: node.style.map((declaration) => ({ name: declaration.name, value: text(declaration.value) })) }
        : {}),
      children: plain(node.children),
    }
  })
}

function box(attrs: Record<string, SvgValue>): { left: number; top: number; width: number; height: number } {
  const viewBox =
    attrs.viewBox === undefined
      ? []
      : text(attrs.viewBox)
          .trim()
          .split(/[\s,]+/)
          .map(Number)
  if (viewBox.length === 4 && viewBox.every(Number.isFinite) && viewBox[2]! > 0 && viewBox[3]! > 0)
    return { left: viewBox[0]!, top: viewBox[1]!, width: viewBox[2]!, height: viewBox[3]! }
  const size = (name: string): number => {
    const value = attrs[name] === undefined ? "" : text(attrs[name])
    const number = value.endsWith("%") ? Number.NaN : Number.parseFloat(value)
    return Number.isFinite(number) && number > 0 ? number : DEFAULT_SIZE
  }
  return { left: 0, top: 0, width: size("width"), height: size("height") }
}

/** One SVG file as an Iconify icon; `shown` is the file's path in an error. */
export function readSvgIcon(source: string, shown: string): IconifyIcon {
  const root = sanitizeSvg(source, shown).find(
    (node): node is Exclude<SvgNode, SvgValue> =>
      typeof node === "object" && !Array.isArray(node) && node.tag === "svg",
  )
  if (!root) throw new DiagnosticError(HAMUR_E5905, {}, { at: shown })
  const { left, top, width, height } = box(root.attrs)
  const paint = Object.entries(root.attrs).filter(([name]) => PAINT.has(name))
  const children = paint.length
    ? [{ tag: "g", attrs: Object.fromEntries(paint), children: root.children }]
    : root.children
  return { body: svgMarkup(plain(children), ""), width, height, ...(left ? { left } : {}), ...(top ? { top } : {}) }
}

function files(dir: string, recursive: boolean, segments: string[] = []): Array<{ file: string; segments: string[] }> {
  const found: Array<{ file: string; segments: string[] }> = []
  for (const name of readdirSync(dir).sort()) {
    if (name.startsWith(".")) continue
    const file = join(dir, name)
    if (statSync(file).isDirectory()) {
      if (recursive) found.push(...files(file, true, [...segments, name]))
    } else if (SVG_FILE.test(name)) found.push({ file, segments: [...segments, name.replace(SVG_FILE, "")] })
  }
  return found
}

/** The `.svg` files of `entry.dir` as one collection, each read once; an icon is named by its path segments joined with `-`. */
export function readCustomCollection(rootDir: string, entry: CustomCollection): IconifyJSON {
  const icons: Record<string, IconifyIcon> = {}
  const origin: Record<string, string> = {}
  for (const { file, segments } of files(entry.dir, entry.recursive)) {
    const shown = relative(rootDir, file).split(sep).join("/")
    const name = segments.join("-")
    if (!NAME_PATTERN.test(name))
      throw new DiagnosticError(
        HAMUR_E5906,
        { name: JSON.stringify(name), pattern: String(NAME_PATTERN) },
        { at: shown },
      )
    if (Object.hasOwn(icons, name))
      throw new DiagnosticError(HAMUR_E5907, { name: JSON.stringify(name), origin: origin[name]! }, { at: shown })
    icons[name] = readSvgIcon(readFileSync(file, "utf8"), shown)
    origin[name] = shown
  }
  return { prefix: entry.prefix, icons }
}

/** The custom collections whose `dir` holds `file`, when it is an `.svg`. */
export const isCustomFile = (entries: CustomCollection[], file: string): CustomCollection[] =>
  SVG_FILE.test(file)
    ? entries.filter((entry) => !relative(entry.dir, file).startsWith("..") && relative(entry.dir, file) !== "")
    : []
