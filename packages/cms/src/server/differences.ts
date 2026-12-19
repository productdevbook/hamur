import { stringifyMarkdown, type MdNode, type MdRoot } from "hamur/markdown"
import { withoutHeadingLinks } from "hamur/markdown/internal"
import { componentName, isComponent, isElement, isRoot } from "../body.ts"
import { isMediaId, MEDIA_ROUTE } from "./media-url.ts"
import { same } from "./mixed.ts"
import { referred } from "./schema-ref.ts"

/** One change between two versions of an entry: a field, a block of a document or an item of a list, by the place an editor knows it at. */
export interface Difference {
  /** `Title`, `SEO › Description`, `Body › 3. Paragraph`. */
  label: string
  change: "added" | "removed" | "changed"
  /** What it was, as text; unset for what was added. */
  before?: string
  /** What it is, as text; unset for what was removed. */
  after?: string
}

/** What an editor changes of an entry. */
export interface EntryContent {
  path: string | null
  data: Readonly<Record<string, unknown>>
  body: unknown
}

/** The JSON Schemas that give the fields their labels: of the collection's data, and of the props of a block by its Markdown name. */
export interface DifferenceForms {
  data: unknown
  block(tag: string): unknown
}

type Json = Readonly<Record<string, unknown>>

/** One block of a document or item of a list; two of one kind and text are the same one. */
interface Part {
  kind: string
  text: string
  /** What is compared when the part changed and the one before it was of its kind. */
  inner?: { tag: string; props: Json; children: readonly MdNode[] } | { item: unknown }
}

/** The cells of the table two lists are matched in; past them what is not the same at their start and end counts as changed. */
const CELLS_MAX = 1_000_000

const isRecord = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value)

const isEmpty = (value: unknown): boolean =>
  value === undefined || value === null || value === "" || (Array.isArray(value) && !value.length)

const at = (label: string, part: string) => (label === "" ? part : `${label} › ${part}`)

/** The nodes of a document or of an element that stands in the data; `undefined` for any other value. */
function nodesOf(value: unknown): MdNode[] | undefined {
  if (isRoot(value)) return withoutHeadingLinks(value).slice(2) as MdNode[]
  return isElement(value) ? [value] : undefined
}

/** The subschema of a field and the name the form shows over it. */
function fieldOf(root: unknown, schema: unknown, key: string): { label: string; schema: unknown } {
  const properties = isRecord(schema) ? schema.properties : undefined
  const found = isRecord(properties) && Object.hasOwn(properties, key) ? properties[key] : undefined
  const field = isRecord(found) && typeof found.$ref === "string" ? referred(root, found.$ref) : found
  const title = isRecord(field) ? field.title : undefined
  return { label: typeof title === "string" ? title : key, schema: field }
}

const itemsOf = (schema: unknown): unknown => (isRecord(schema) ? schema.items : undefined)

/** The keys of `values`, those the schema names first and in its order. */
function keysOf(schema: unknown, values: readonly Json[]): string[] {
  const held = new Set(values.flatMap((value) => Object.keys(value)))
  const named = isRecord(schema) && isRecord(schema.properties) ? Object.keys(schema.properties) : []
  return [...new Set([...named.filter((key) => held.has(key)), ...held])]
}

/** A value with nothing in it, such as a date or a choice, as a person reads it. */
function leafText(schema: unknown, value: unknown): string {
  if (typeof value === "boolean") return value ? "Yes" : "No"
  if (isRecord(schema) && schema["x-hamur-cms"] === "media" && isMediaId(value)) return `${MEDIA_ROUTE}${value}`
  return String(value)
}

/** `nodes` as Markdown, or as their bare text where they cannot be written as it. */
function markdownOf(nodes: readonly MdNode[]): string {
  const root: MdRoot = ["root", {}, ...nodes]
  try {
    return stringifyMarkdown(root, { unwritten: "text" }).trim()
  } catch {
    const text = (node: unknown): string =>
      typeof node === "string" ? node : Array.isArray(node) ? node.slice(2).map(text).join("") : ""
    return nodes.map(text).join("\n")
  }
}

/** Two lists side by side: what stays, what went, what came, and what went and came at one place. */
function matched(before: readonly Part[], after: readonly Part[]): Array<[Part | undefined, Part | undefined]> {
  const keys = new Map<string, number>()
  const numbers = (parts: readonly Part[]) =>
    parts.map(({ kind, text }) => {
      const key = `${kind}\n${text}`
      if (!keys.has(key)) keys.set(key, keys.size)
      return keys.get(key)!
    })
  const [one, two] = [numbers(before), numbers(after)]
  let start = 0
  while (start < one.length && start < two.length && one[start] === two[start]) start++
  let [left, right] = [one.length, two.length]
  while (left > start && right > start && one[left - 1] === two[right - 1]) {
    left--
    right--
  }
  const [rows, columns] = [left - start, right - start]
  const isSmall = rows * columns <= CELLS_MAX
  const width = columns + 1
  const longest = new Uint32Array(isSmall ? (rows + 1) * width : 0)
  if (isSmall)
    for (let row = rows - 1; row >= 0; row--)
      for (let column = columns - 1; column >= 0; column--)
        longest[row * width + column] =
          one[start + row] === two[start + column]
            ? longest[(row + 1) * width + column + 1]! + 1
            : Math.max(longest[(row + 1) * width + column]!, longest[row * width + column + 1]!)

  const pairs: Array<[Part | undefined, Part | undefined]> = []
  let gone: number[] = []
  let come: number[] = []
  const flush = () => {
    for (let index = 0; index < Math.max(gone.length, come.length); index++) {
      const [old, now] = [before[gone[index] ?? -1], after[come[index] ?? -1]]
      if (old && now && old.kind === now.kind) pairs.push([old, now])
      else
        pairs.push(
          ...(old ? [[old, undefined] as [Part, undefined]] : []),
          ...(now ? [[undefined, now] as [undefined, Part]] : []),
        )
    }
    gone = []
    come = []
  }
  let [row, column] = [0, 0]
  while (row < rows || column < columns) {
    const [from, to] = [start + row, start + column]
    if (isSmall && row < rows && column < columns && one[from] === two[to]) {
      flush()
      row++
      column++
    } else if (
      row < rows &&
      (column >= columns || !isSmall || longest[(row + 1) * width + column]! >= longest[row * width + column + 1]!)
    ) {
      gone.push(from)
      row++
    } else {
      come.push(to)
      column++
    }
  }
  flush()
  return pairs
}

const KINDS: Readonly<Record<string, string>> = {
  p: "Paragraph",
  h1: "Heading 1",
  h2: "Heading 2",
  h3: "Heading 3",
  h4: "Heading 4",
  h5: "Heading 5",
  h6: "Heading 6",
  blockquote: "Quote",
  ul: "List",
  ol: "Numbered list",
  pre: "Code",
  hr: "Line",
  html: "HTML",
  table: "Table",
  img: "Image",
}

/**
 * What changed from `before` to `after`, in the words of the form: the path, each field under its label and each block of a document under
 * its kind and place, with the text of both. What no text shows, such as the order of keys, is no difference.
 */
export function differencesOf(before: EntryContent, after: EntryContent, forms: DifferenceForms): Difference[] {
  const found: Difference[] = []
  const changed = (label: string, one: string | undefined, two: string | undefined): void => {
    if (one === two) return
    found.push({
      label,
      change: one === undefined ? "added" : two === undefined ? "removed" : "changed",
      ...(one === undefined ? {} : { before: one }),
      ...(two === undefined ? {} : { after: two }),
    })
  }

  /** The lines `value` is read as, each field of it under its label. */
  const linesOf = (root: unknown, schema: unknown, value: unknown, label = ""): string[] => {
    if (isEmpty(value)) return []
    const nodes = nodesOf(value)
    const line = (text: string) => (label === "" ? text : `${label}: ${text}`)
    if (nodes) return [line(nodes.map((node) => partOf(node).text).join("\n\n"))]
    if (Array.isArray(value))
      return value.some((item) => typeof item === "object" && item !== null)
        ? value.flatMap((item, index) => linesOf(root, itemsOf(schema), item, at(label, String(index + 1))))
        : [line(value.map((item) => leafText(itemsOf(schema), item)).join(", "))]
    if (!isRecord(value)) return [line(leafText(schema, value))]
    return keysOf(schema, [value]).flatMap((key) => {
      const field = fieldOf(root, schema, key)
      return linesOf(root, field.schema, value[key], at(label, field.label))
    })
  }

  const partOf = (node: MdNode): Part => {
    if (!isElement(node)) return { kind: "Text", text: String(node) }
    const [tag, props] = node
    const children = node.slice(2) as MdNode[]
    const slot = tag === "template" ? props.slot : undefined
    if (!isComponent(tag) && slot === undefined) return { kind: KINDS[tag] ?? "Text", text: markdownOf([node]) }
    const kind = slot === undefined ? componentName(tag) : `Slot ${String(slot)}`
    const form = forms.block(tag)
    const own = slot === undefined ? linesOf(form, form, props) : []
    return {
      kind,
      text: [...own, ...children.map((child) => partOf(child).text)].join("\n"),
      inner: { tag, props: slot === undefined ? props : {}, children },
    }
  }

  const parts = (
    label: string,
    one: readonly Part[],
    two: readonly Part[],
    deeper: (label: string, one: Part, two: Part) => void,
  ) => {
    const places = new Map([one, two].flatMap((list) => list.map((part, index) => [part, index + 1] as const)))
    for (const [old, now] of matched(one, two)) {
      const { kind } = (now ?? old)!
      const own = at(label, `${places.get((now ?? old)!)}. ${kind}`)
      if (old?.inner && now?.inner) deeper(own, old, now)
      else changed(own, old?.text, now?.text)
    }
  }

  const blocks = (label: string, one: readonly MdNode[], two: readonly MdNode[]): void =>
    parts(label, one.map(partOf), two.map(partOf), (own, old, now) => {
      const [was, is] = [old.inner, now.inner]
      if (!was || !is || "item" in was || "item" in is) return
      const form = forms.block(is.tag)
      fields(own, form, form, was.props, is.props)
      blocks(own, was.children, is.children)
    })

  const value = (label: string, root: unknown, schema: unknown, one: unknown, two: unknown): void => {
    if (same(one, two)) return
    const [old, now] = [nodesOf(one), nodesOf(two)]
    if ((old || isEmpty(one)) && (now || isEmpty(two))) return blocks(label, old ?? [], now ?? [])
    const isList = (side: unknown) =>
      isEmpty(side) ||
      (Array.isArray(side) && !nodesOf(side) && side.every((item) => typeof item === "object" && item !== null))
    if (isList(one) && isList(two)) {
      const items = (side: unknown) =>
        ((side ?? []) as unknown[]).map((item): Part => ({
          kind: "Item",
          text: linesOf(root, itemsOf(schema), item).join("\n"),
          inner: { item },
        }))
      return parts(label, isEmpty(one) ? [] : items(one), isEmpty(two) ? [] : items(two), (own, was, is) => {
        if (was.inner && is.inner && "item" in was.inner && "item" in is.inner)
          value(own, root, itemsOf(schema), was.inner.item, is.inner.item)
      })
    }
    const isGroup = (side: unknown) => isEmpty(side) || isRecord(side)
    if (isGroup(one) && isGroup(two))
      return fields(label, root, schema, isRecord(one) ? one : {}, isRecord(two) ? two : {})
    const text = (side: unknown) => (isEmpty(side) ? undefined : linesOf(root, schema, side).join("\n"))
    changed(label, text(one), text(two))
  }

  const fields = (label: string, root: unknown, schema: unknown, one: Json, two: Json): void => {
    for (const key of keysOf(schema, [one, two])) {
      const field = fieldOf(root, schema, key)
      value(at(label, field.label), root, field.schema, one[key], two[key])
    }
  }

  changed("Path", before.path ?? undefined, after.path ?? undefined)
  fields("", forms.data, forms.data, before.data, after.data)
  value("Body", undefined, undefined, before.body, after.body)
  return found
}

const MEDIA_NAMED = new RegExp(
  `${MEDIA_ROUTE}([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})(?:\\.\\d+\\.[a-z0-9]+)?`,
  "g",
)

/** The ids of the media files the texts of `differences` name. */
export const mediaNamed = (differences: readonly Difference[]): string[] => [
  ...new Set(
    differences.flatMap(({ before = "", after = "" }) =>
      [...`${before} ${after}`.matchAll(MEDIA_NAMED)].map(([, id]) => id!),
    ),
  ),
]

/** `differences` with each address of a media file written as `nameOf` its id. */
export const withMediaNames = (differences: readonly Difference[], nameOf: (id: string) => string): Difference[] => {
  const named = (text: string) => text.replace(MEDIA_NAMED, (_, id: string) => nameOf(id))
  return differences.map(({ before, after, ...rest }) => ({
    ...rest,
    ...(before === undefined ? {} : { before: named(before) }),
    ...(after === undefined ? {} : { after: named(after) }),
  }))
}
