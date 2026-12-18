import type { MdElement, MdNode, MdProps, MdRoot } from "hamur/markdown"
import { useLogger, type StandardSchemaV1 } from "hamur/server"
import { componentName, componentsOf, DEPTH_MAX, documentProblem, isComponent, placeText, type Place } from "../body.ts"
import { same } from "./mixed.ts"

/** The `propsSchema` of each component that is a block, by its Markdown name. */
export type BlockSchemas = Readonly<Record<string, StandardSchemaV1>>

type Issue = { message: string; path: Place }

/** Why a document is not saved: the first issue in `message`. */
export interface Refusal {
  message: string
  issues: Issue[]
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

const isElement = (value: unknown): value is MdElement =>
  Array.isArray(value) && typeof value[0] === "string" && isRecord(value[1])

const isRoot = (value: unknown): value is MdRoot => isElement(value) && value[0] === "root"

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

/** The documents in the rich text fields of `data`, each with its place, as `form`, the JSON Schema of the collection, names them. */
function* richTexts(
  form: unknown,
  data: unknown,
  at: Place,
): Generator<{ value: unknown; at: Place }, void, undefined> {
  if (!isRecord(form) || data === undefined || data === null) return
  if (form["x-hamur-cms"] === "markdown") return yield { value: data, at }
  if (isRecord(form.properties) && isRecord(data))
    for (const [name, field] of Object.entries(form.properties))
      if (Object.hasOwn(data, name)) yield* richTexts(field, data[name], [...at, name])
  if (isRecord(form.items) && Array.isArray(data))
    for (const [index, item] of data.entries()) yield* richTexts(form.items, item, [...at, index])
}

/** The documents of an entry a save sends: its `body`, and the rich text fields of its `data`. */
export interface SavedDocuments {
  /** `<collection>/<id>`, which a message names. */
  entry: string
  form: unknown
  data: Record<string, unknown> | undefined
  body: unknown
  /** The `data` and `body` the entry has now; read when a component without a `propsSchema` is sent. */
  stored(): Promise<{ data: unknown; body: unknown } | undefined>
}

/**
 * The first document of a save the CMS does not store: one that is no Markdown AST within the bounds, or has a block whose props its
 * `propsSchema` refuses. The props of a component without a schema cannot be checked, so it is stored only as the entry has it already.
 */
export async function refuseDocuments(
  schemas: BlockSchemas,
  { entry, form, data, body, stored }: SavedDocuments,
): Promise<Refusal | undefined> {
  const documents = [
    ...(body === undefined || body === null ? [] : [{ value: body, at: ["body"] as Place }]),
    ...richTexts(form, data, []),
  ]
  let kept: Promise<Array<{ tag: string; props: MdProps }>> | undefined
  const isKept = async (tag: string, props: MdProps) => {
    kept ??= stored().then((now) =>
      [...rootsOf(now?.body), ...rootsOf(now?.data)].flatMap((root) => [...componentsOf(root, [])]),
    )
    return (await kept).some((one) => one.tag === tag && same(one.props, props))
  }
  for (const { value, at } of documents) {
    const problem = documentProblem(value, at)
    if (problem) return { message: `${entry}: ${placeText(problem.path)}: ${problem.message}`, issues: [problem] }
    for (const { tag, props, path } of componentsOf(value as MdNode, at)) {
      const schema = Object.hasOwn(schemas, tag) ? schemas[tag] : undefined
      const issues = schema
        ? await propsIssues(schema, props)
        : (await isKept(tag, props))
          ? []
          : [{ message: "the component exports no propsSchema, so its props cannot be checked", path: [] }]
      if (issues.length)
        return {
          message: `block ${JSON.stringify(componentName(tag))} at ${placeText(path)}: ${issueText(issues[0]!)}`,
          issues: issues.map((issue) => ({ ...issue, path: [...path, "props", ...issue.path] })),
        }
    }
  }
  return undefined
}

/** The documents at any depth of a stored value. */
function rootsOf(value: unknown): MdRoot[] {
  if (isRoot(value)) return [value]
  if (typeof value !== "object" || value === null) return []
  return Object.values(value).flatMap(rootsOf)
}

/** An `html` node without text: every renderer writes nothing for it, and the nodes after it keep their places. */
const NOTHING: MdNode = ["html", {}]

type Refused = (tag: string, issue: string) => void

async function checkedNode(schemas: BlockSchemas, node: MdNode, refused: Refused, left = DEPTH_MAX): Promise<MdNode> {
  if (!isElement(node)) return node
  if (left < 0) return NOTHING
  const [tag, props] = node
  if (isComponent(tag) && Object.hasOwn(schemas, tag)) {
    const [issue] = await propsIssues(schemas[tag]!, props)
    if (issue) {
      refused(tag, issueText(issue))
      return NOTHING
    }
  }
  let changed = false
  const children: MdNode[] = []
  for (const child of node.slice(2) as MdNode[]) {
    const next = await checkedNode(schemas, child, refused, left - 1)
    changed ||= next !== child
    children.push(next)
  }
  return changed ? [tag, props, ...children] : node
}

/** `value` with the blocks of the documents in it checked; no rich text field is deeper than `DEPTH_MAX`. */
async function checkedValue<T>(schemas: BlockSchemas, value: T, refused: Refused, left = DEPTH_MAX): Promise<T> {
  if (isRoot(value)) return (await checkedNode(schemas, value, refused)) as T
  if (typeof value !== "object" || value === null || left === 0) return value
  if (Array.isArray(value)) {
    const items = await Promise.all(value.map((item) => checkedValue(schemas, item, refused, left - 1)))
    return items.some((item, index) => item !== value[index]) ? (items as T) : value
  }
  let next = value
  for (const [name, item] of Object.entries(value)) {
    const checked = await checkedValue(schemas, item, refused, left - 1)
    if (checked !== item) next = { ...next, [name]: checked }
  }
  return next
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
 * admin: a block whose props fail becomes a node that renders nothing, and a line names it once per entry version.
 */
export function createBlockCheck(
  schemas: BlockSchemas,
  warn: (line: string, tenant: string) => void = (line, tenant) =>
    useLogger().child({ name: "cms", tenant }).warn(line),
): <T extends { body?: unknown }>(value: T, entry: ReadEntry) => Promise<T> {
  if (!Object.keys(schemas).length) return async (value) => value
  const logged = new Set<string>()
  return async (value, { tenant, collection, id, version }) => {
    const lines = new Set<string>()
    const refused: Refused = (tag, issue) =>
      lines.add(
        `cms: block ${JSON.stringify(componentName(tag))} of entry ${JSON.stringify(`${collection}/${id}`)} has props its propsSchema refuses: ${issue}`,
      )
    const fields = await checkedValue(schemas, value, refused)
    // ContentRenderer renders any node given as a body, a root or not.
    const body = isRoot(value.body) ? fields.body : await checkedNode(schemas, value.body as MdNode, refused)
    const checked = body === fields.body ? fields : { ...fields, body }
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
