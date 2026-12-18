import type { MdElement, MdNode, MdProps } from "hamur/markdown"
import { useLogger, type StandardSchemaV1 } from "hamur/server"
import {
  allowedBlock,
  componentName,
  componentsOf,
  DEPTH_MAX,
  documentsOf,
  entryNameIn,
  isComponent,
  isElement,
  placeText,
  richTextProblem,
  richTexts,
  slotNames,
  type Place,
  type RichText,
} from "../body.ts"
import type { AdminBlock } from "./admin/types.ts"
import { same } from "./mixed.ts"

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

/** Every document of a save: the body, the rich text fields, an `excerpt`, which is rendered as the body is, and any other at any depth of the data. */
function savedTexts(form: unknown, data: Record<string, unknown> | undefined, body: unknown): RichText[] {
  const marked = [...richTexts(form, data, [])]
  const known = new Set(marked.map(({ value }) => value))
  const excerpt =
    Array.isArray(data?.excerpt) && !known.has(data.excerpt) ? [{ value: data.excerpt, at: ["excerpt"] }] : []
  for (const { value } of excerpt) known.add(value)
  const others = documentsOf(data).filter(({ root }) => !known.has(root))
  return [
    ...(body === undefined || body === null ? [] : [{ value: body, at: ["body"], required: false }]),
    ...marked,
    ...excerpt.map((one) => ({ ...one, required: false })),
    ...others.map(({ root, at }) => ({ value: root, at, required: false })),
  ]
}

/** The issues of a component node at a save, and the first as the message names it. */
async function blockIssues(
  blocks: AppBlocks,
  node: MdElement,
  path: Place,
  isKept: () => Promise<boolean>,
): Promise<{ text: string; issues: Issue[] } | undefined> {
  const { props, schema } = blockOf(blocks, node[0])
  if (!props) {
    const message = schema
      ? "the propsSchema gives no JSON Schema, so the names of its props are not known"
      : "the component exports no propsSchema, so its props cannot be checked"
    if (!(await isKept())) return { text: message, issues: [{ message, path: [...path, "props"] }] }
  } else {
    const left = allowedBlock(node, props)
    const issues = [
      ...left.props.map((name) => ({
        message: `${JSON.stringify(name)} is not a prop its propsSchema declares`,
        path: [...path, "props", name],
      })),
      ...left.slots.map(({ name, index }) => ({
        message: `${JSON.stringify(name)} cannot be the name of a slot`,
        path: [...path, "children", index],
      })),
    ]
    if (issues.length) return { text: issues[0]!.message, issues }
  }
  const issues = schema ? await propsIssues(schema, node[1]) : []
  return issues.length
    ? {
        text: issueText(issues[0]!),
        issues: issues.map((issue) => ({ ...issue, path: [...path, "props", ...issue.path] })),
      }
    : undefined
}

/**
 * The first document of a save the CMS does not store: one that is no Markdown AST within the bounds, is required and holds no node, or has a
 * block that carries what its `propsSchema` does not declare or refuses. The props of a component whose schema names none cannot be checked, so it is
 * stored only as the entry has it already. A name every entry has itself is no field of `data`.
 */
export async function refuseDocuments(
  blocks: AppBlocks,
  { entry, form, data, body, stored }: SavedDocuments,
): Promise<Refusal | undefined> {
  const taken = data && entryNameIn(data)
  if (taken !== undefined) {
    const message = "Every entry has this itself; send it beside data"
    return { message: `${entry}: ${taken}: ${message}`, issues: [{ message, path: [taken] }] }
  }
  let kept: Promise<MdElement[]> | undefined
  const isKept = async (node: MdElement) => {
    kept ??= stored().then((now) =>
      documentsOf([now?.body, now?.data]).flatMap(({ root }) => [...componentsOf(root, [])].map((one) => one.node)),
    )
    return (await kept).some(
      (one) => one[0] === node[0] && same(one[1], node[1]) && same(slotNames(one), slotNames(node)),
    )
  }
  for (const text of savedTexts(form, data, body)) {
    const problem = richTextProblem(text)
    if (problem) return { message: `${entry}: ${placeText(problem.path)}: ${problem.message}`, issues: [problem] }
    for (const { node, path } of componentsOf(text.value as MdNode, text.at)) {
      const refused = await blockIssues(blocks, node, path, () => isKept(node))
      if (refused)
        return {
          message: `block ${JSON.stringify(componentName(node[0]))} at ${placeText(path)}: ${refused.text}`,
          issues: refused.issues,
        }
    }
  }
  return undefined
}

/** An `html` node without text: every renderer writes nothing for it, and the nodes after it keep their places. */
const NOTHING: MdNode = ["html", {}]

/** Takes what a read leaves out of the component `tag`. */
type Refused = (tag: string, what: string) => void

async function checkedNode(blocks: AppBlocks, node: MdNode, refused: Refused, left = DEPTH_MAX): Promise<MdNode> {
  if (!isElement(node)) return node
  if (left < 0) return NOTHING
  let allowed: MdElement = node
  const [tag] = node
  if (isComponent(tag)) {
    const { props, schema } = blockOf(blocks, tag)
    if (props) {
      const answer = allowedBlock(node, props)
      allowed = answer.node
      for (const name of answer.props)
        refused(tag, `holds ${JSON.stringify(name)}, which its propsSchema does not declare; it is left out`)
      for (const { name } of answer.slots)
        refused(tag, `holds a slot ${JSON.stringify(name)}, which cannot be the name of a slot; it is left out`)
    }
    const [issue] = schema ? await propsIssues(schema, allowed[1]) : []
    if (issue) {
      refused(tag, `has props its propsSchema refuses: ${issueText(issue)}`)
      return NOTHING
    }
  }
  let changed = allowed !== node
  const children: MdNode[] = []
  for (const child of allowed.slice(2) as MdNode[]) {
    const next = await checkedNode(blocks, child, refused, left - 1)
    changed ||= next !== child
    children.push(next)
  }
  return changed ? [tag, allowed[1], ...children] : node
}

/** What a renderer takes as a body: a node, a list of nodes, or an object with its `ast`. */
async function checkedBody(blocks: AppBlocks, value: unknown, refused: Refused): Promise<unknown> {
  if (isElement(value)) return checkedNode(blocks, value, refused)
  if (Array.isArray(value)) {
    const nodes: unknown[] = []
    for (const node of value) nodes.push(await checkedNode(blocks, node as MdNode, refused))
    return nodes.some((node, index) => node !== value[index]) ? nodes : value
  }
  const { ast } = (value ?? {}) as { ast?: unknown }
  if (!Array.isArray(ast)) return value
  const checked = await checkedNode(blocks, ast as unknown as MdNode, refused)
  return checked === ast ? value : { ...(value as object), ast: checked }
}

/** `value` with `next` at `at`, the arrays and objects on the way copied. */
function withAt(value: unknown, at: Place, next: unknown): unknown {
  const copyOf = (one: unknown) =>
    (Array.isArray(one) ? [...one] : { ...(one as object) }) as Record<string | number, unknown>
  if (!at.length) return next
  const copy = copyOf(value)
  let holder = copy
  for (const key of at.slice(0, -1)) holder = holder[key] = copyOf(holder[key]) as Record<string | number, unknown>
  holder[at.at(-1)!] = next
  return copy
}

/** The fields a renderer takes, where a list of nodes is a document too. */
const BODIES = ["body", "excerpt"]

/** An entry, or a row with its fields under `data`, with every document in it checked. */
async function checkedFields<T extends object>(blocks: AppBlocks, value: T, refused: Refused): Promise<T> {
  let checked: unknown = value
  const put = (at: Place, before: unknown, next: unknown) => {
    if (next !== before) checked = withAt(checked, at, next)
  }
  const bodies = new Set<unknown>()
  for (const [holder, at] of [
    [value, []],
    [(value as { data?: unknown }).data, ["data"]],
  ] as Array<[unknown, Place]>) {
    if (typeof holder !== "object" || holder === null || Array.isArray(holder)) continue
    for (const name of BODIES) {
      const body = (holder as Record<string, unknown>)[name]
      if (!Array.isArray(body) && !Array.isArray((body as { ast?: unknown } | null | undefined)?.ast)) continue
      bodies.add(JSON.stringify([...at, name]))
      put([...at, name], body, await checkedBody(blocks, body, refused))
    }
  }
  for (const { root, at } of documentsOf(value)) {
    const isBody = bodies.has(JSON.stringify(at.slice(0, at[0] === "data" ? 2 : 1)))
    if (!isBody) put(at, root, await checkedNode(blocks, root, refused))
  }
  return checked as T
}

/** The lines logged, so that one stands once per entry version; emptied when it grows past this. */
const LOGGED_MAX = 10_000

/** An entry a query reads, as the log names it; `version` is read when a block of it is refused. */
export interface ReadEntry {
  tenant: string
  collection: string
  id: string
  version(): Promise<number>
}

/**
 * Checks the blocks of a stored value again as it is read, since a row can be older than the component's `propsSchema` or written past the
 * admin: a prop or slot a block may not carry is left out, a block whose props fail becomes a node that renders nothing, and a line names each
 * once per entry version.
 */
export function createBlockCheck(
  blocks: AppBlocks,
  warn: (line: string, tenant: string) => void = (line, tenant) =>
    useLogger().child({ name: "cms", tenant }).warn(line),
): <T extends object>(value: T, entry: ReadEntry) => Promise<T> {
  if (!blocks.list.length) return async (value) => value
  const logged = new Set<string>()
  return async (value, { tenant, collection, id, version }) => {
    const lines = new Set<string>()
    const refused: Refused = (tag, what) =>
      lines.add(
        `cms: block ${JSON.stringify(componentName(tag))} of entry ${JSON.stringify(`${collection}/${id}`)} ${what}`,
      )
    const checked = await checkedFields(blocks, value, refused)
    if (!lines.size) return checked
    const at = await version()
    for (const line of lines) {
      const key = JSON.stringify([tenant, at, line])
      if (logged.has(key)) continue
      if (logged.size >= LOGGED_MAX) logged.clear()
      logged.add(key)
      warn(line, tenant)
    }
    return checked
  }
}
