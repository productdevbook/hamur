import type { MdNode, MdProps } from "hamur/markdown"

/** How deep the nodes of a document nest, and the JSON of one prop. */
export const DEPTH_MAX = 64
/** The nodes, and the values of their props, a document holds in all. */
export const NODES_MAX = 50_000

/** The Markdown elements a stored document may hold: what `stringifyMarkdown` writes. */
export const ELEMENTS: ReadonlySet<string> = new Set([
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "blockquote",
  "ul",
  "ol",
  "li",
  "pre",
  "hr",
  "html",
  "table",
  "thead",
  "tbody",
  "tr",
  "th",
  "td",
  "em",
  "strong",
  "del",
  "a",
  "img",
  "code",
  "br",
  "span",
  "template",
])

/** Elements of the AST that `stringifyMarkdown` has no syntax for. */
const UNWRITTEN = new Set(["u", "math"])
const COMPONENT = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/
const PROP = /^[A-Za-z_][\w-]*$/

export type Place = Array<string | number>
export interface Problem {
  message: string
  path: Place
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const shown = (value: unknown): string => {
  const text = JSON.stringify(value) ?? String(value)
  return text.length > 60 ? `${text.slice(0, 60)}…` : text
}

/** `["body", "children", 3]` as `body.children[3]`. */
export const placeText = (path: Place): string =>
  path.map((part, index) => (typeof part === "number" ? `[${part}]` : index === 0 ? part : `.${part}`)).join("")

/** The component of a Markdown name: `my-card` is `MyCard`. */
export const componentName = (tag: string): string =>
  tag
    .split("-")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join("")

export const isComponent = (tag: string): boolean => !ELEMENTS.has(tag) && !UNWRITTEN.has(tag) && tag !== "root"

/**
 * The first problem of `value` as a Markdown AST a browser sent, found at `at`: its shape, its element and component names, the names of
 * a component's props, and the bounds `DEPTH_MAX` and `NODES_MAX`, past which it reads no further. What a prop holds is not checked.
 */
export function documentProblem(value: unknown, at: Place): Problem | undefined {
  let count = 0
  const over = (path: Place): Problem | undefined =>
    ++count > NODES_MAX ? { message: `Must not hold more than ${NODES_MAX} nodes and prop values`, path } : undefined

  const json = (item: unknown, path: Place, left: number): Problem | undefined => {
    const problem = over(at)
    if (problem) return problem
    if (typeof item !== "object" || item === null) return undefined
    if (left === 0) return { message: `Must not nest more than ${DEPTH_MAX} deep`, path }
    for (const child of Array.isArray(item) ? item : Object.values(item)) {
      const found = json(child, path, left - 1)
      if (found) return found
    }
    return undefined
  }

  const node = (item: unknown, path: Place, depth: number): Problem | undefined => {
    const problem = over(at)
    if (problem) return problem
    if (typeof item === "string") return undefined
    if (depth > DEPTH_MAX) return { message: `Must not nest more than ${DEPTH_MAX} deep`, path }
    if (!Array.isArray(item) || typeof item[0] !== "string" || !isRecord(item[1]))
      return { message: `Expected text or [tag, props, ...children] (got ${shown(item)})`, path }
    const [tag, props] = item as [string, Record<string, unknown>]
    if (UNWRITTEN.has(tag)) return { message: `${shown(tag)} cannot be written as Markdown`, path }
    if ((tag === "root") !== (depth === 0) || (tag !== "root" && !ELEMENTS.has(tag) && !COMPONENT.test(tag)))
      return { message: `${shown(tag)} is not a Markdown element or a component name`, path }
    const named = tag === "span" || isComponent(tag)
    for (const [name, prop] of Object.entries(props)) {
      if (named && (!PROP.test(name) || name === "__proto__"))
        return { message: `${shown(name)} cannot be the name of a prop`, path }
      const found = json(prop, path, DEPTH_MAX)
      if (found) return found
    }
    for (let index = 2; index < item.length; index++) {
      const found = node(item[index], [...path, "children", index - 2], depth + 1)
      if (found) return found
    }
    return undefined
  }

  if (!Array.isArray(value) || value[0] !== "root")
    return { message: `Expected a Markdown AST, ["root", {}, ...children] (got ${shown(value)})`, path: at }
  return node(value, at, 0)
}

/** Each component node of a checked document, with its place, in document order. */
export function* componentsOf(
  node: MdNode,
  at: Place,
): Generator<{ tag: string; props: MdProps; path: Place }, void, undefined> {
  if (typeof node === "string") return
  if (isComponent(node[0])) yield { tag: node[0], props: node[1], path: at }
  for (let index = 2; index < node.length; index++)
    yield* componentsOf(node[index] as MdNode, [...at, "children", index - 2])
}

/** A rich text field of an entry's data: its value, its place, and whether its object requires it. */
export interface RichText {
  value: unknown
  at: Place
  required: boolean
}

/** The values in the rich text fields of `data`, as `form`, the JSON Schema of the collection, marks them. */
export function* richTexts(
  form: unknown,
  data: unknown,
  at: Place,
  required = false,
): Generator<RichText, void, undefined> {
  if (!isRecord(form) || data === undefined || data === null) return
  if (form["x-hamur-cms"] === "markdown") return yield { value: data, at, required }
  if (isRecord(data)) {
    const properties = isRecord(form.properties) ? form.properties : {}
    const names = Array.isArray(form.required) ? form.required : []
    for (const [name, value] of Object.entries(data)) {
      const field = Object.hasOwn(properties, name) ? properties[name] : form.additionalProperties
      yield* richTexts(field, value, [...at, name], names.includes(name))
    }
  } else if (Array.isArray(data) && isRecord(form.items))
    for (const [index, item] of data.entries()) yield* richTexts(form.items, item, [...at, index])
}

/** The first problem of a rich text field: that of its document, or that a required one holds no node. */
export const richTextProblem = ({ value, at, required }: RichText): Problem | undefined =>
  documentProblem(value, at) ??
  (required && (value as unknown[]).length === 2 ? { message: "Must hold at least one node", path: at } : undefined)
