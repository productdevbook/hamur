import type { MdElement, MdNode, MdProps, MdRoot } from "hamur/markdown"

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

/** Names a component may spread on an element, where the renderer would check them: no slot has one. */
export const ACTING_SLOTS: ReadonlySet<string> = new Set([
  "children",
  "style",
  "key",
  "ref",
  "srcset",
  "href",
  "src",
  "formaction",
  "action",
  "poster",
  "cite",
  "data",
  "ping",
  "background",
])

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

/** The attributes the editor and the outputs read as text. */
const TEXT_PROPS: Readonly<Record<string, readonly string[]>> = {
  a: ["href", "title"],
  img: ["src", "alt", "title"],
  pre: ["language", "filename", "meta"],
}
/** What each part of a table holds, and the one element each of them stands in. */
const TABLE_PARTS: Readonly<Record<string, readonly string[]>> = {
  table: ["thead", "tbody"],
  thead: ["tr"],
  tbody: ["tr"],
  tr: ["th", "td"],
}
const PART_OF: Readonly<Record<string, readonly string[]>> = {
  thead: ["table"],
  tbody: ["table"],
  tr: ["thead", "tbody"],
  th: ["tr"],
  td: ["tr"],
}
const listed = (names: readonly string[]) => names.map((name) => JSON.stringify(name)).join(" or ")

/** What is wrong with a table, a part of one, an image, a link or a code block; `parent` is the tag of the element around it. */
function elementProblem(tag: string, props: Record<string, unknown>, children: unknown[], parent: string | undefined) {
  const text = TEXT_PROPS[tag]?.find((name) =>
    props[name] === undefined ? tag === "img" && name === "src" : typeof props[name] !== "string",
  )
  if (text !== undefined) return `The ${shown(text)} of ${shown(tag)} must be a string (got ${shown(props[text])})`
  const around = PART_OF[tag]
  if (around && !around.includes(parent ?? "")) return `${shown(tag)} stands only in ${listed(around)}`
  const parts = TABLE_PARTS[tag]
  if (!parts) return undefined
  if (!children.length) return `${shown(tag)} must hold a ${listed(parts)}`
  const other = children.find((child) => !Array.isArray(child) || !parts.includes(child[0]))
  return other === undefined ? undefined : `${shown(tag)} holds only ${listed(parts)} (got ${shown(other)})`
}

/**
 * The first problem of `value` as a Markdown AST a browser sent, found at `at`: its shape, its element and component names, how its tables
 * nest, the attributes that must be text, the names of a component's props, and the bounds `DEPTH_MAX` and `NODES_MAX`, past which it reads no further. What a prop holds is not checked.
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

  const node = (item: unknown, path: Place, depth: number, parent?: string): Problem | undefined => {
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
    const wrong = elementProblem(tag, props, item.slice(2), parent)
    if (wrong !== undefined) return { message: wrong, path }
    const named = tag === "span" || isComponent(tag)
    for (const [name, prop] of Object.entries(props)) {
      if (named && (!PROP.test(name) || name === "__proto__"))
        return { message: `${shown(name)} cannot be the name of a prop`, path }
      const found = json(prop, path, DEPTH_MAX)
      if (found) return found
    }
    for (let index = 2; index < item.length; index++) {
      const found = node(item[index], [...path, "children", index - 2], depth + 1, tag)
      if (found) return found
    }
    return undefined
  }

  if (!Array.isArray(value) || value[0] !== "root")
    return { message: `Expected a Markdown AST, ["root", {}, ...children] (got ${shown(value)})`, path: at }
  return node(value, at, 0)
}

/** Whether `value` is an element or a component of the AST, `[tag, props, ...children]`. */
export const isElement = (value: unknown): value is MdElement =>
  Array.isArray(value) && typeof value[0] === "string" && isRecord(value[1])

/** The slot a `template` child of a component fills, `undefined` for any other child and for the default slot. */
const slotOf = (child: MdNode | undefined): string | undefined => {
  const name = isElement(child) && child[0] === "template" ? child[1].slot : undefined
  return typeof name === "string" && name !== "default" ? name : undefined
}

/** The named slots of a component node, sorted. */
export const slotNames = (node: MdElement): string[] =>
  [...new Set((node.slice(2) as MdNode[]).map(slotOf).filter((name) => name !== undefined))].sort()

/** A component node with what it may carry, and what `allowedBlock` left out. */
export interface AllowedBlock {
  node: MdElement
  /** The names of the props left out. */
  props: string[]
  /** The slots left out, `index` the place of each `template` among the children. */
  slots: Array<{ name: string; index: number }>
}

/**
 * `node` with only the props `declared` names and the slots that cannot stand in for one. Renderers give a component its props as written
 * with its slots spread over them, so a prop no schema has seen, `children`, or a slot named as a checked prop would reach it unchecked.
 */
export function allowedBlock(node: MdElement, declared: readonly string[]): AllowedBlock {
  const [tag, given] = node
  const children = node.slice(2) as MdNode[]
  const isDeclared = (name: string) => name !== "children" && declared.includes(name)
  const props = Object.keys(given).filter((name) => !isDeclared(name))
  const slots = children.flatMap((child, index) => {
    const name = slotOf(child)
    const isFree =
      name === undefined ||
      (COMPONENT.test(name) && !ACTING_SLOTS.has(name) && !name.startsWith("on") && !declared.includes(name))
    return isFree ? [] : [{ name, index }]
  })
  if (!props.length && !slots.length) return { node, props, slots }
  const left = new Set(slots.map(({ index }) => index))
  return {
    node: [
      tag,
      Object.fromEntries(Object.entries(given).filter(([name]) => isDeclared(name))) as MdProps,
      ...children.filter((_, index) => !left.has(index)),
    ],
    props,
    slots,
  }
}

/** Each component node of a checked document, with its place, in document order. */
export function* componentsOf(node: MdNode, at: Place): Generator<{ node: MdElement; path: Place }, void, undefined> {
  if (typeof node === "string") return
  if (isComponent(node[0])) yield { node, path: at }
  for (let index = 2; index < node.length; index++)
    yield* componentsOf(node[index] as MdNode, [...at, "children", index - 2])
}

/** The documents at any depth of `value`, each `["root", {}, ...]`, with their places. It nests no call, so no depth of the JSON ends it. */
export function documentsOf(value: unknown): Array<{ root: MdRoot; at: Place }> {
  interface Step {
    value: unknown
    key?: string | number
    from?: Step
  }
  const found: Array<{ root: MdRoot; at: Place }> = []
  const left: Step[] = [{ value }]
  for (let step = left.pop(); step; step = left.pop()) {
    const { value: one } = step
    if (typeof one !== "object" || one === null) continue
    if (isElement(one) && one[0] === "root") {
      const at: Place = []
      for (let up: Step | undefined = step; up?.key !== undefined; up = up.from) at.unshift(up.key)
      found.push({ root: one as MdRoot, at })
      continue
    }
    const inside = Array.isArray(one) ? [...one.entries()] : Object.entries(one)
    for (const [key, item] of inside.reverse())
      if (typeof item === "object" && item !== null) left.push({ value: item, key, from: step })
  }
  return found
}

/** What an entry has itself: no field of its data, which is never read as one. */
const ENTRY_NAMES = ["id", "collection", "path", "locale", "body"]

/** The first name in `data` that every entry has itself. */
export const entryNameIn = (data: Readonly<Record<string, unknown>>): string | undefined =>
  ENTRY_NAMES.find((name) => Object.hasOwn(data, name))

/** The `data` of a row without the names every entry has itself. */
export const ownFields = (data: Record<string, unknown>): Record<string, unknown> =>
  entryNameIn(data) === undefined
    ? data
    : Object.fromEntries(Object.entries(data).filter(([name]) => !ENTRY_NAMES.includes(name)))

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
