import type { MdElement, MdNode, MdProps, MdRoot } from "hamur/markdown"
import { isMarkdownComponent, isMarkdownNode } from "hamur/markdown/internal"

/** How deep the nodes of a document nest, and the JSON of one prop. */
export const DEPTH_MAX = 64
/** The nodes, and the values of their props, a document holds in all. */
export const NODES_MAX = 50_000
/** How deep the JSON of one field of an entry's data nests, outside its documents. */
export const VALUE_DEPTH_MAX = 100
/** The strings, numbers, booleans, `null`s, arrays and objects the data of an entry holds in all, each document as one. */
export const VALUES_MAX = 50_000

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

const LINK_SCHEMES = ["http", "https", "mailto", "tel", "sms"]
export const IMAGE_SCHEMES = ["http", "https"]

/** Whether `url` is a path or has one of `schemes`, as a browser reads it: without line breaks and the spaces around it. */
export function safeUrl(url: string, schemes: readonly string[] = LINK_SCHEMES): boolean {
  const scheme = /^([a-z][a-z\d+.-]*):/i.exec(url.replace(/[\t\n\r]/g, "").replace(/^[\x00-\x20]+/, ""))?.[1]
  return scheme === undefined || schemes.includes(scheme.toLowerCase())
}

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

const SHOWN_MAX = 60

/** The first characters of `value` as JSON; it reads no further, so no depth or size of it costs anything. */
function shown(value: unknown): string {
  let text = ""
  const write = (item: unknown): void => {
    if (typeof item !== "object" || item === null) {
      text +=
        (typeof item === "string" ? JSON.stringify(item.slice(0, SHOWN_MAX)) : JSON.stringify(item)) ?? String(item)
      return
    }
    const isList = Array.isArray(item)
    text += isList ? "[" : "{"
    let separator = ""
    for (const key in item) {
      if (text.length > SHOWN_MAX) return
      text += separator + (isList ? "" : `${JSON.stringify(key.slice(0, SHOWN_MAX))}:`)
      separator = ","
      write((item as Record<string, unknown>)[key])
    }
    text += isList ? "]" : "}"
  }
  write(value)
  return text.length > SHOWN_MAX ? `${text.slice(0, SHOWN_MAX)}…` : text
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

export const isComponent = isMarkdownComponent

/** Whether a stored node may have `tag`: an element of the AST or the name of a component. */
export const isKnownTag = (tag: string): boolean =>
  ELEMENTS.has(tag) || UNWRITTEN.has(tag) || tag === "root" || isComponent(tag)

/** Lists by tag, without a prototype: a component may be named `constructor`. */
const byTag = (lists: Record<string, readonly string[]>): Readonly<Record<string, readonly string[]>> =>
  Object.assign(Object.create(null), lists)

/** The attributes the editor and the outputs read as text. */
const TEXT_PROPS = byTag({
  a: ["href", "title"],
  img: ["src", "alt", "title"],
  pre: ["language", "filename", "meta"],
})
/** What each part of a table holds, and the one element each of them stands in. */
const TABLE_PARTS = byTag({
  table: ["thead", "tbody"],
  thead: ["tr"],
  tbody: ["tr"],
  tr: ["th", "td"],
})
const PART_OF = byTag({
  thead: ["table"],
  tbody: ["table"],
  tr: ["thead", "tbody"],
  th: ["tr"],
  td: ["tr"],
})
const listed = (names: readonly string[]) => names.map((name) => JSON.stringify(name)).join(" or ")

/** What is wrong with a table, a part of one, an image, a link or a code block; `parent` is the tag of the element around it. */
function elementProblem(tag: string, props: Record<string, unknown>, children: unknown[], parent: string | undefined) {
  const text = TEXT_PROPS[tag]?.find((name) =>
    props[name] === undefined ? tag === "img" && name === "src" : typeof props[name] !== "string",
  )
  if (text !== undefined) return `The ${shown(text)} of ${shown(tag)} must be a string (got ${shown(props[text])})`
  if (tag === "template" && !(parent !== undefined && isComponent(parent)))
    return `"template" stands only in a component, whose slot it is`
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
 * nest, a `template` outside a component, the attributes that must be text, the names of a component's props, and the bounds `DEPTH_MAX` and `NODES_MAX`, past which it reads no further. What a prop holds is not checked.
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
    if ((tag === "root") !== (depth === 0) || (tag !== "root" && !ELEMENTS.has(tag) && !isComponent(tag)))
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
export const isElement = (value: unknown): value is MdElement => typeof value !== "string" && isMarkdownNode(value)

/** Whether `value` is a document, `["root", {}, ...]`. */
export const isRoot = (value: unknown): value is MdRoot => isElement(value) && value[0] === "root"

/**
 * Whether arrays and objects nest more than `left` deep in `value`, or `count`, the values before it, passes `VALUES_MAX`; it reads no
 * further than that. Each value `isText` takes is one, as a Markdown AST has bounds of its own.
 */
export function outgrows(
  value: unknown,
  left: number,
  count: { values: number } = { values: 0 },
  isText: (value: unknown) => boolean = () => false,
): boolean {
  if (++count.values > VALUES_MAX) return true
  if (typeof value !== "object" || value === null || isText(value)) return false
  if (left === 0) return true
  if (Array.isArray(value)) return value.some((item) => outgrows(item, left - 1, count, isText))
  return Object.keys(value).some((name) => outgrows((value as Record<string, unknown>)[name], left - 1, count, isText))
}

/** The first field of `data` past `VALUE_DEPTH_MAX` or `VALUES_MAX`. */
export function dataProblem(
  data: Readonly<Record<string, unknown>>,
  isText: (value: unknown) => boolean,
): Problem | undefined {
  const count = { values: 0 }
  const over = Object.keys(data).find((name) => outgrows(data[name], VALUE_DEPTH_MAX, count, isText))
  if (over === undefined) return undefined
  return count.values > VALUES_MAX
    ? { message: `Must not hold more than ${VALUES_MAX} values in all`, path: [] }
    : { message: `Must not nest more than ${VALUE_DEPTH_MAX} deep`, path: [over] }
}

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

/** Each element of a checked document, in document order; its place is made when it is asked for. */
export function* documentElements(
  node: MdNode,
  at: () => Place,
): Generator<{ node: MdElement; at: () => Place }, void, undefined> {
  if (typeof node === "string") return
  yield { node, at }
  for (let index = 2; index < node.length; index++)
    yield* documentElements(node[index] as MdNode, () => [...at(), "children", index - 2])
}

/** The source of an `html` node. */
export const htmlOf = (node: MdElement) =>
  node
    .slice(2)
    .filter((child) => typeof child === "string")
    .join("")
    .trim()

/** Why no editor adds `node`, an element that is no component, and the text of it that is refused. */
export function contentProblem(node: MdElement): { message: string; text: string } | undefined {
  const [tag, props] = node
  if (tag === "html") {
    const [first = ""] = htmlOf(node).split("\n")
    return first === "" ? undefined : { message: `Raw HTML is not taken: ${first.slice(0, 60)}`, text: first }
  }
  if (tag === "a" && typeof props.href === "string" && !safeUrl(props.href))
    return {
      message: `A link is a path, or a URL of http, https, mailto, tel or sms (got ${JSON.stringify(props.href.slice(0, 60))})`,
      text: props.href,
    }
  if (tag === "img" && typeof props.src === "string" && !(props.src !== "" && safeUrl(props.src, IMAGE_SCHEMES)))
    return {
      message: `An image is a path, or a URL of http or https (got ${JSON.stringify(props.src.slice(0, 60))})`,
      text: props.src,
    }
  const name = Object.keys(props).find(
    (key) => /^on/i.test(key) || (tag === "span" && ACTING_SLOTS.has(key.toLowerCase())),
  )
  return name === undefined
    ? undefined
    : { message: `${JSON.stringify(name)} cannot be an attribute of ${JSON.stringify(tag)}`, text: name }
}

/** Whether a save takes `value` as the prop `name` of `tag`: its type, its name, its depth, and every element and document in it. */
export function isSavedProp(tag: string, name: string, value: unknown): boolean {
  const isBlock = isComponent(tag)
  if (name === "__proto__" || ((isBlock || tag === "span") && !PROP.test(name))) return false
  if (TEXT_PROPS[tag]?.includes(name) && typeof value !== "string") return false
  if (outgrows(value, DEPTH_MAX) || (!isBlock && contentProblem([tag, { [name]: value }] as MdElement))) return false
  for (const { node } of elementsOf(value)) {
    if (isRoot(node)) {
      const nodes = node.slice(2) as MdNode[]
      if (documentProblem(node, []) || !nodes.every((one) => typeof one === "string" || isSavedNode(one))) return false
    } else if (!isComponent(node[0]) && contentProblem(node)) return false
  }
  return true
}

/** Whether a save takes `node`, which stands in a document, from somebody who adds it. */
export function isSavedNode(node: MdElement): boolean {
  if (documentProblem(["root", {}, node], [])) return false
  for (const { node: one } of documentElements(node, () => []))
    if (Object.entries(one[1]).some(([name, value]) => !isSavedProp(one[0], name, value)) || one[0] === "html")
      return false
  return true
}

/**
 * The elements in `value`, any JSON, whatever holds them: a renderer takes a node, a list of nodes or `{ ast }`, so each is one. Nothing in
 * a document, `["root", {}, ...]`, nor in what `skip` takes. It nests no call, so no depth of the JSON ends it, and reads each value once.
 */
export function* elementsOf(
  value: unknown,
  skip: (value: unknown) => boolean = () => false,
): Generator<{ node: MdElement; at: () => Place }, void, undefined> {
  interface Step {
    value: unknown
    key?: string | number
    from?: Step
  }
  const left: Step[] = [{ value }]
  for (let step = left.pop(); step; step = left.pop()) {
    const { value: one } = step
    if (typeof one !== "object" || one === null || skip(one)) continue
    if (isElement(one)) {
      const last = step
      const at = () => {
        const place: Place = []
        for (let up: Step | undefined = last; up?.key !== undefined; up = up.from) place.push(up.key)
        return place.reverse()
      }
      yield { node: one, at }
      if (one[0] === "root") continue
    }
    const inside: Array<[string | number, unknown]> = Array.isArray(one) ? [...one.entries()] : Object.entries(one)
    for (const [key, item] of inside.reverse())
      if (typeof item === "object" && item !== null) left.push({ value: item, key, from: step })
  }
}

/** Every element in `value`, in its documents too. */
export function elementsWithin(value: unknown): MdElement[] {
  const found: MdElement[] = []
  const left: unknown[] = [value]
  while (left.length) {
    const one = left.pop()
    if (typeof one !== "object" || one === null) continue
    if (isElement(one)) found.push(one)
    for (const item of Object.values(one)) left.push(item)
  }
  return found
}

/** An `html` node without text: every renderer writes nothing for it, and the nodes after it keep their places. */
export const NOTHING: MdNode = ["html", {}]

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
