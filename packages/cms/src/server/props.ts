import type { MdElement, MdNode, MdProps } from "hamur/markdown"
import { markdownNodes } from "hamur/markdown/internal"
import { useLogger, type StandardSchemaV1 } from "hamur/server"
import {
  allowedBlock,
  componentName,
  dataProblem,
  DEPTH_MAX,
  documentElements,
  elementsOf,
  entryNameIn,
  isComponent,
  isElement,
  isKnownTag,
  isRoot,
  NODES_MAX,
  outgrows,
  ownFields,
  placeText,
  richTextProblem,
  richTexts,
  slotNames,
  VALUE_DEPTH_MAX,
  VALUES_MAX,
  type Place,
  type RichText,
} from "../body.ts"
import type { AdminBlock } from "./admin/types.ts"

/** The components that are blocks, with the names of the props each declares, and the `propsSchema` itself of each, by its Markdown name. */
export interface AppBlocks {
  list: readonly AdminBlock[]
  schemas: Readonly<Record<string, StandardSchemaV1>>
}

type Issue = { message: string; path: Place }

/** Why a document is not saved: the first issue in `message`. */
export interface Refusal {
  message: string
  issues: Issue[]
}

const keyOf = (segment: PropertyKey | StandardSchemaV1.PathSegment): string | number => {
  const key = typeof segment === "object" ? segment.key : segment
  return typeof key === "symbol" ? String(key) : key
}

const issueText = ({ message, path }: Issue) => (path.length ? `${path.join(".")}: ${message}` : message)

/** The issues `schema` has with `props`, none when they pass; a schema that throws refuses them. */
async function propsIssues(schema: StandardSchemaV1, props: MdProps): Promise<Issue[]> {
  try {
    const { issues } = await schema["~standard"].validate(props)
    if (!issues) return []
    const found = issues.map(({ message, path }) => ({ message, path: (path ?? []).map(keyOf) }))
    return found.length ? found : [{ message: "the props do not pass", path: [] }]
  } catch (error) {
    return [{ message: error instanceof Error ? error.message : String(error), path: [] }]
  }
}

/** The documents of an entry a save sends: its `body`, and those in its `data`. */
export interface SavedDocuments {
  /** `<collection>/<id>`, which a message names. */
  entry: string
  /** The JSON Schema of the collection, which marks its rich text fields. */
  form: unknown
  data: Record<string, unknown> | undefined
  body: unknown
  /** The `data` and `body` the entry has now; read when a block whose props cannot be checked is sent. */
  stored(): Promise<{ data: unknown; body: unknown } | undefined>
}

/** The block of `blocks` a component is, and its `propsSchema`. */
function blockOf(
  { list, schemas }: AppBlocks,
  tag: string,
): { props: readonly string[] | null; schema?: StandardSchemaV1 } {
  const block = list.find(({ name }) => name === tag)
  return {
    props: block?.props ?? null,
    ...(Object.hasOwn(schemas, tag) ? { schema: schemas[tag]! } : {}),
  }
}

/** What a save sends as a document: the body, the rich text fields and an `excerpt` that is no text, which is rendered as the body is. */
function savedTexts(form: unknown, data: Record<string, unknown> | undefined, body: unknown): RichText[] {
  const marked = [...richTexts(form, data, [])]
  const excerpt = data?.excerpt
  const isMarked = marked.some(({ value }) => value === excerpt)
  return [
    ...(body === undefined || body === null ? [] : [{ value: body, at: ["body"], required: false }]),
    ...marked,
    ...(excerpt !== undefined && excerpt !== null && typeof excerpt !== "string" && !isMarked
      ? [{ value: excerpt, at: ["excerpt"], required: false }]
      : []),
  ]
}

/** `value` as JSON with the keys of each object in one order, so that equal values are one string. */
const canonical = (value: unknown): string =>
  JSON.stringify(value, (_, item: unknown) =>
    typeof item === "object" && item !== null && !Array.isArray(item)
      ? Object.fromEntries(Object.entries(item).sort(([a], [b]) => (a < b ? -1 : 1)))
      : item,
  )

/** What a component must have in common with a stored one to be kept: its tag, props and slots; `undefined` when its props are past every bound. */
const keptKey = (node: MdElement): string | undefined =>
  outgrows(node[1], VALUE_DEPTH_MAX) ? undefined : canonical([node[0], node[1], slotNames(node)])

/** The issues of a component node at a save, and the first as the message names it. */
async function blockIssues(
  blocks: AppBlocks,
  node: MdElement,
  at: () => Place,
  isKept: () => Promise<boolean>,
): Promise<{ text: string; issues: Issue[] } | undefined> {
  const { props, schema } = blockOf(blocks, node[0])
  if (!props) {
    const message = schema
      ? "the propsSchema gives no JSON Schema, so the names of its props are not known"
      : "the component exports no propsSchema, so its props cannot be checked"
    if (!(await isKept())) return { text: message, issues: [{ message, path: [...at(), "props"] }] }
  } else {
    const left = allowedBlock(node, props)
    const issues = [
      ...left.props.map((name) => ({
        message: `${JSON.stringify(name)} is not a prop its propsSchema declares`,
        path: [...at(), "props", name],
      })),
      ...left.slots.map(({ name, index }) => ({
        message: `${JSON.stringify(name)} cannot be the name of a slot`,
        path: [...at(), "children", index],
      })),
    ]
    if (issues.length) return { text: issues[0]!.message, issues }
  }
  const issues = schema ? await propsIssues(schema, node[1]) : []
  return issues.length
    ? {
        text: issueText(issues[0]!),
        issues: issues.map((issue) => ({ ...issue, path: [...at(), "props", ...issue.path] })),
      }
    : undefined
}

/**
 * The first document of a save the CMS does not store: one that is no Markdown AST within the bounds, is required and holds no node, or has a
 * block that carries what its `propsSchema` does not declare or refuses. An element anywhere else in `data`, in a prop too, is checked as a
 * block, since a renderer takes it without a document around it. The props of a component whose schema names none cannot be checked, so it is
 * stored only as the entry has it already. A name every entry has itself is no field of `data`, and `data` has bounds of its own.
 */
export async function refuseDocuments(
  blocks: AppBlocks,
  { entry, form, data, body, stored }: SavedDocuments,
): Promise<Refusal | undefined> {
  const refusal = ({ message, path }: Issue): Refusal => ({
    message: `${entry}: ${path.length ? `${placeText(path)}: ` : ""}${message}`,
    issues: [{ message, path }],
  })
  const taken = data && entryNameIn(data)
  if (taken !== undefined)
    return refusal({ message: "Every entry has this itself; send it beside data", path: [taken] })
  const texts = savedTexts(form, data, body)
  const own = new Set(texts.map(({ value }) => value))
  const over = data && dataProblem(data, (value) => own.has(value) || isRoot(value))
  if (over) return refusal(over)

  let kept: Promise<Set<string | undefined>> | undefined
  const isKept = async (node: MdElement) => {
    kept ??= stored().then((now) => new Set(storedComponents([now?.body, now?.data]).map(keptKey)))
    const key = keptKey(node)
    return key !== undefined && (await kept).has(key)
  }
  const block = async (node: MdElement, at: () => Place): Promise<Refusal | undefined> => {
    const refused = await blockIssues(blocks, node, at, () => isKept(node))
    return (
      refused && {
        message: `block ${JSON.stringify(componentName(node[0]))} at ${placeText(at())}: ${refused.text}`,
        issues: refused.issues,
      }
    )
  }
  const document = async (text: RichText, at: () => Place): Promise<Refusal | undefined> => {
    const problem = richTextProblem({ ...text, at: [] })
    if (problem) return refusal({ ...problem, path: [...at(), ...problem.path] })
    for (const { node, at: place } of documentElements(text.value as MdNode, at)) {
      const refused =
        (isComponent(node[0]) ? await block(node, place) : undefined) ??
        (await elements(node[1], () => [...place(), "props"]))
      if (refused) return refused
    }
    return undefined
  }
  const elements = async (value: unknown, at: () => Place): Promise<Refusal | undefined> => {
    for (const found of elementsOf(value, (one) => own.has(one))) {
      const place = () => [...at(), ...found.at()]
      const refused = isRoot(found.node)
        ? await document({ value: found.node, at: [], required: false }, place)
        : isComponent(found.node[0])
          ? await block(found.node, place)
          : undefined
      if (refused) return refused
    }
    return undefined
  }

  for (const text of texts) {
    const refused = await document(text, () => text.at)
    if (refused) return refused
  }
  return elements(data, () => [])
}

/** Every component node in `value`, in its documents too. */
function storedComponents(value: unknown): MdElement[] {
  const found: MdElement[] = []
  const left: unknown[] = [value]
  while (left.length) {
    const one = left.pop()
    if (typeof one !== "object" || one === null) continue
    if (isElement(one) && isComponent(one[0])) found.push(one)
    for (const item of Object.values(one)) left.push(item)
  }
  return found
}

/** An `html` node without text: every renderer writes nothing for it, and the nodes after it keep their places. */
const NOTHING: MdNode = ["html", {}]

const NOT_A_NODE = "holds a node that is no Markdown element or component; it is left out"
const TOO_LARGE = `holds data nested more than ${VALUE_DEPTH_MAX} deep or of more than ${VALUES_MAX} values; its lists and objects are left out`

const TOO_LONG = `holds a document of more than ${NODES_MAX} nodes and prop values; what is past them is left out`

/** Takes what a read leaves out of the entry, of the component `tag` when one is named. */
type Refused = (what: string, tag?: string) => void

const sameItems = (a: readonly unknown[], b: readonly unknown[]): boolean =>
  a.length === b.length && a.every((item, index) => item === b[index])

/** The check of the stored values of one read. What it gives is made of what it recognises; a value it changes nothing in is the same one. */
function reader(blocks: AppBlocks, refused: Refused) {
  /** The component `node` with what it may carry, `undefined` when its props are refused. */
  async function allowedOf(node: MdElement): Promise<MdElement | undefined> {
    const [tag] = node
    const { props, schema } = blockOf(blocks, tag)
    let allowed = node
    if (props) {
      const answer = allowedBlock(node, props)
      allowed = answer.node
      for (const name of answer.props)
        refused(`holds ${JSON.stringify(name)}, which its propsSchema does not declare; it is left out`, tag)
      for (const { name } of answer.slots)
        refused(`holds a slot ${JSON.stringify(name)}, which cannot be the name of a slot; it is left out`, tag)
    }
    const [issue] = schema ? await propsIssues(schema, allowed[1]) : []
    if (!issue) return allowed
    refused(`has props its propsSchema refuses: ${issueText(issue)}`, tag)
    return undefined
  }

  /** The nodes of `values` up to the bound of their document, which `count` counts towards as a save does. */
  async function nodes(values: readonly unknown[], left: number, count: { values: number }): Promise<MdNode[]> {
    const out: MdNode[] = []
    for (const value of values) {
      if (count.values >= NODES_MAX) {
        refused(TOO_LONG)
        break
      }
      out.push(await node(value, left, count))
    }
    return out
  }

  /** A node of a document, `NOTHING` for what is none. */
  async function node(value: unknown, left = DEPTH_MAX, count = { values: 0 }): Promise<MdNode> {
    count.values++
    if (typeof value === "string") return value
    if (
      !isElement(value) ||
      !isKnownTag(value[0]) ||
      left < 0 ||
      Object.values(value[1]).some((prop) => outgrows(prop, DEPTH_MAX, count))
    ) {
      refused(count.values > NODES_MAX ? TOO_LONG : NOT_A_NODE)
      return NOTHING
    }
    const allowed = isComponent(value[0]) ? await allowedOf(value) : value
    if (!allowed) return NOTHING
    const props = (await anything(allowed[1])) as MdProps
    const given = allowed.slice(2)
    const children = await nodes(given, left - 1, count)
    const isSame = allowed === value && props === allowed[1] && sameItems(children, given)
    return isSame ? value : [allowed[0], props, ...children]
  }

  /** What a renderer takes as a body: a node, a list of nodes, or an object with its `ast`. `undefined` for any other value. */
  async function body(value: unknown): Promise<unknown> {
    if (value === undefined || value === null || typeof value === "string") return value
    if (isElement(value)) return node(value)
    if (Array.isArray(value) && (!value.length || markdownNodes(value).length)) {
      const checked = await nodes(value, DEPTH_MAX, { values: 0 })
      return sameItems(checked, value) ? value : checked
    }
    const { ast } = value as { ast?: unknown }
    if (!Array.isArray(value) && Array.isArray(ast)) {
      const checked = await body(ast)
      return checked === ast ? value : checked && { ast: checked }
    }
    refused(NOT_A_NODE)
    return undefined
  }

  /** Any JSON within the bounds, with each element in it checked as a block and each document as one. */
  async function anything(value: unknown): Promise<unknown> {
    if (typeof value !== "object" || value === null || elementsOf(value).next().done) return value
    if (isRoot(value)) return node(value)
    let held: object = value
    if (isElement(value) && isComponent(value[0])) {
      const allowed = await allowedOf(value)
      if (!allowed) return NOTHING
      held = allowed
    }
    let changed = held !== value
    const entries: Array<[string, unknown]> = []
    for (const [key, item] of Object.entries(held)) {
      const next = await anything(item)
      changed ||= next !== item
      entries.push([key, next])
    }
    if (!changed) return value
    return Array.isArray(held) ? entries.map(([, item]) => item) : Object.fromEntries(entries)
  }

  /** The fields of an entry: its `body` and `excerpt` are documents by their names, which no key deeper in it is. */
  async function fields<T extends object>(value: T): Promise<T> {
    const entries = Object.entries(value)
    const isText = (one: unknown) => isRoot(one)
    const isOwn = (name: string) => BODIES.includes(name)
    const data = Object.fromEntries(entries.filter(([name]) => !isOwn(name)))
    const isLarge = dataProblem(ownFields(data), isText) !== undefined
    if (isLarge) refused(TOO_LARGE)
    let changed = false
    const checked: Array<[string, unknown]> = []
    for (const [name, field] of entries) {
      if (isLarge && !isOwn(name) && typeof field === "object" && field !== null && !isRoot(field)) {
        changed = true
        continue
      }
      const next = isOwn(name) ? await body(field) : await anything(field)
      changed ||= next !== field
      if (next !== undefined) checked.push([name, next])
      else if (name === "body") checked.push([name, ["root", {}]])
    }
    return changed ? (Object.fromEntries(checked) as T) : value
  }
  return fields
}

/** The fields a renderer takes, where a list of nodes is a document too. */
const BODIES: readonly string[] = ["body", "excerpt"]

/** The lines logged, so that one stands once per entry version; emptied when it grows past this. */
const LOGGED_MAX = 10_000

/**
 * Checks the blocks of stored entries again as they are read, since a row can be older than the component's `propsSchema` or written past the
 * admin: a prop or slot a block may not carry is left out, a block whose props fail and a value that is no node become a node that renders
 * nothing, the lists and objects of data past the bounds of a save are left out, and a line names each once per entry version,
 * which `versionsOf` gives for the entries with a line, asked once a read; a failure of it fails no read.
 */
export function createBlockCheck(
  blocks: AppBlocks,
  warn: (line: string, tenant: string) => void = (line, tenant) =>
    useLogger().child({ name: "cms", tenant }).warn(line),
): <T extends { id: string }>(
  tenant: string,
  collection: string,
  rows: readonly T[],
  versionsOf: (ids: readonly string[]) => Promise<ReadonlyMap<string, number>>,
) => Promise<T[]> {
  const logged = new Set<string>()
  return async (tenant, collection, rows, versionsOf) => {
    const linesOf = new Map<string, Set<string>>()
    const checked = await Promise.all(
      rows.map((row) => {
        const { id } = row
        const entry = `entry ${JSON.stringify(`${collection}/${id}`)}`
        const refused: Refused = (what, tag) => {
          const lines = linesOf.get(id) ?? new Set()
          linesOf.set(id, lines)
          lines.add(
            `cms: ${tag === undefined ? entry : `block ${JSON.stringify(componentName(tag))} of ${entry}`} ${what}`,
          )
        }
        return reader(blocks, refused)(row)
      }),
    )
    if (!linesOf.size) return checked
    const versions = await versionsOf([...linesOf.keys()]).catch(() => new Map<string, number>())
    for (const [id, lines] of linesOf)
      for (const line of lines) {
        const key = JSON.stringify([tenant, versions.get(id) ?? 0, line])
        if (logged.has(key)) continue
        if (logged.size >= LOGGED_MAX) logged.clear()
        logged.add(key)
        warn(line, tenant)
      }
    return checked
  }
}
