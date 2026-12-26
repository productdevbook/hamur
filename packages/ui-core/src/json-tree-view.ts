import { formatPaginationLabel } from './pagination'
import type { ClipboardFailure } from './clipboard'

/**
 * JSON Tree View, a component upstream does not have (`docs/design/log/json-tree-view.md`,
 * decision 73): the node model of a value as Tree items (JSON Pointer ids, ranges, cycles, the
 * texts), the copy writer, the path, the search matchers and the texts. Built lazily: a node's
 * members exist only once something asks for them.
 */

export type JsonTreeViewType =
  | 'object'
  | 'array'
  | 'string'
  | 'number'
  | 'boolean'
  | 'null'
  | 'bigint'
  | 'date'
  | 'undefined'
  | 'circular'
  | 'range'

export type JsonTreeViewQueryTarget = 'all' | 'keys' | 'values'

export type JsonTreeViewPathSegment = string | number

export type JsonTreeViewSortKeys = boolean | ((a: string, b: string) => number)

export interface JsonTreeViewRange {
  start: number
  /** Inclusive. */
  end: number
}

export interface JsonTreeViewNode {
  /** JSON Pointer; a range's id ends in `/~r{start}-{end}`. */
  id: string
  type: JsonTreeViewType
  /** An object member's key, an array member's index, `null` for a range or the root. */
  key: string | number | null
  /** The member's value; the slice for a range. */
  value: unknown
  /** Keys and indices from the value, ranges skipped. */
  path: readonly JsonTreeViewPathSegment[]
  /** 1-based. */
  level: number
  /** The members of a container, `null` for a leaf. */
  count: number | null
  range: JsonTreeViewRange | null
  /** The Value's text. */
  text: string
}

export interface JsonTreeViewCopyDetails {
  node: JsonTreeViewNode
  text: string
  failure: ClipboardFailure | null
}

export interface JsonTreeViewLabels {
  /** The description of each type, read after an item's name. */
  types: Record<JsonTreeViewType, string>
  /** The Count of an object. */
  keys: string
  keysOne: string
  /** The Count of an array or a range. */
  count: string
  countOne: string
  /** The Key of a range; `{start}` and `{end}` are the first and last index. */
  range: string
  /** The Value of a reference to an ancestor. */
  circular: string
  /** The Value of an invalid date. */
  invalidDate: string
  /** Announced after Ctrl/Cmd+C wrote the item. */
  copied: string
  /** Announced after Ctrl/Cmd+C failed. */
  copyFailed: string
  /** Announced after a search with several matches. */
  matches: string
  matchesOne: string
  noMatches: string
}

export type JsonTreeViewLabelsInput = Partial<Omit<JsonTreeViewLabels, 'types'>> & {
  types?: Partial<Record<JsonTreeViewType, string>> | undefined
}

export const DEFAULT_JSON_TREE_VIEW_LABELS: JsonTreeViewLabels = {
  types: {
    object: 'object',
    array: 'array',
    string: 'string',
    number: 'number',
    boolean: 'boolean',
    null: 'null',
    bigint: 'big integer',
    date: 'date',
    undefined: 'undefined',
    circular: 'circular reference',
    range: 'range',
  },
  keys: '{count} keys',
  keysOne: '1 key',
  count: '{count} items',
  countOne: '1 item',
  range: '[{start}…{end}]',
  circular: '[Circular]',
  invalidDate: 'Invalid Date',
  copied: 'Copied',
  copyFailed: 'Copy failed',
  matches: '{count} matches',
  matchesOne: '1 match',
  noMatches: 'No matches',
}

export const JSON_TREE_VIEW_TYPES: readonly JsonTreeViewType[] = Object.keys(
  DEFAULT_JSON_TREE_VIEW_LABELS.types,
) as JsonTreeViewType[]

/** The texts with the given ones replacing the defaults; `types` merges per type. */
export function getJsonTreeViewLabels(
  labels: JsonTreeViewLabelsInput | undefined,
): JsonTreeViewLabels {
  const result: JsonTreeViewLabels = {
    ...DEFAULT_JSON_TREE_VIEW_LABELS,
    types: { ...DEFAULT_JSON_TREE_VIEW_LABELS.types },
  }
  if (!labels) {
    return result
  }
  for (const key of Object.keys(labels) as (keyof JsonTreeViewLabels)[]) {
    const value = labels[key]
    if (value === undefined) {
      continue
    }
    if (key === 'types') {
      for (const type of Object.keys(value) as JsonTreeViewType[]) {
        const text = (value as Partial<Record<JsonTreeViewType, string>>)[type]
        if (text !== undefined) {
          result.types[type] = text
        }
      }
    } else {
      ;(result as unknown as Record<string, string>)[key] = value as string
    }
  }
  return result
}

// ---------------------------------------------------------------------------------------------
// Types and texts
// ---------------------------------------------------------------------------------------------

const CONTAINER_TYPES = new Set<JsonTreeViewType>(['object', 'array', 'range'])
const PRIMITIVE_TYPES = new Set<JsonTreeViewType>([
  'string',
  'number',
  'boolean',
  'null',
  'bigint',
  'date',
  'undefined',
])

/** Whether a type has members: an object, an array or a range. */
export function isJsonTreeViewContainerType(type: JsonTreeViewType) {
  return CONTAINER_TYPES.has(type)
}

function isDate(value: unknown): value is Date {
  return Object.prototype.toString.call(value) === '[object Date]'
}

function isOmitted(value: unknown) {
  return typeof value === 'function' || typeof value === 'symbol'
}

/**
 * The type of a value as JSON sees it: a function or a symbol is `undefined`. `circular` and
 * `range` depend on the value's place, so `createJsonTreeViewNodes` gives them.
 */
export function getJsonTreeViewType(value: unknown): JsonTreeViewType {
  if (value === null) {
    return 'null'
  }
  switch (typeof value) {
    case 'string':
      return 'string'
    case 'number':
      return 'number'
    case 'boolean':
      return 'boolean'
    case 'bigint':
      return 'bigint'
    case 'object':
      if (isDate(value)) {
        return 'date'
      }
      return Array.isArray(value) ? 'array' : 'object'
    default:
      return 'undefined'
  }
}

function formatNumber(value: number) {
  if (Number.isNaN(value)) {
    return 'NaN'
  }
  if (Object.is(value, -0)) {
    return '-0'
  }
  return String(value)
}

function safeGet(target: any, key: PropertyKey): unknown {
  try {
    return target[key]
  } catch {
    return undefined
  }
}

function safeKeys(target: object): string[] {
  try {
    return Object.keys(target)
  } catch {
    return []
  }
}

/** The members an object shows: its own enumerable string keys whose value JSON can hold. */
function getShownKeys(target: object): string[] {
  return safeKeys(target).filter((key) => !isOmitted(safeGet(target, key)))
}

function getMemberCount(value: unknown, type: JsonTreeViewType): number | null {
  if (type === 'array') {
    return (value as unknown[]).length
  }
  if (type === 'object') {
    return getShownKeys(value as object).length
  }
  return null
}

/**
 * The Value's text: a string as JSON writes it, numbers with `NaN`, `Infinity` and `-0` kept, a
 * bigint's digits, a date's ISO text, `{}` / `[]` for an empty container and `{…}` / `[…]`
 * otherwise; a range has none.
 */
export function getJsonTreeViewText(
  value: unknown,
  type: JsonTreeViewType,
  labels: JsonTreeViewLabels = DEFAULT_JSON_TREE_VIEW_LABELS,
): string {
  switch (type) {
    case 'string':
      return JSON.stringify(value)
    case 'number':
      return formatNumber(value as number)
    case 'boolean':
      return String(value)
    case 'null':
      return 'null'
    case 'undefined':
      return 'undefined'
    case 'bigint':
      return String(value)
    case 'date': {
      const time = (value as Date).getTime()
      return Number.isNaN(time) ? labels.invalidDate : (value as Date).toISOString()
    }
    case 'circular':
      return labels.circular
    case 'object':
      return getMemberCount(value, type) === 0 ? '{}' : '{…}'
    case 'array':
      return (value as unknown[]).length === 0 ? '[]' : '[…]'
    default:
      return ''
  }
}

function formatCount(count: number, locale: Intl.LocalesArgument | undefined) {
  return new Intl.NumberFormat(locale).format(count)
}

/** The Count's text: `{count} keys` for an object, `{count} items` for an array or a range. */
export function getJsonTreeViewCountLabel(
  node: JsonTreeViewNode,
  labels: JsonTreeViewLabels = DEFAULT_JSON_TREE_VIEW_LABELS,
  locale?: Intl.LocalesArgument,
): string {
  if (node.count == null) {
    return ''
  }
  if (node.type === 'object') {
    return node.count === 1
      ? labels.keysOne
      : formatPaginationLabel(labels.keys, { count: formatCount(node.count, locale) })
  }
  return node.count === 1
    ? labels.countOne
    : formatPaginationLabel(labels.count, { count: formatCount(node.count, locale) })
}

/** The Key's text: the key, the index's digits or the range label; `null` for a keyless node. */
export function getJsonTreeViewKeyText(
  node: JsonTreeViewNode,
  labels: JsonTreeViewLabels = DEFAULT_JSON_TREE_VIEW_LABELS,
): string | null {
  if (node.range) {
    return formatPaginationLabel(labels.range, { start: node.range.start, end: node.range.end })
  }
  return node.key === null ? null : String(node.key)
}

/** The match count read after a search: none, one, or several. */
export function getJsonTreeViewMatchAnnouncement(
  count: number,
  labels: JsonTreeViewLabels = DEFAULT_JSON_TREE_VIEW_LABELS,
  locale?: Intl.LocalesArgument,
): string {
  if (count === 0) {
    return labels.noMatches
  }
  if (count === 1) {
    return labels.matchesOne
  }
  return formatPaginationLabel(labels.matches, { count: formatCount(count, locale) })
}

// ---------------------------------------------------------------------------------------------
// Identity and ranges
// ---------------------------------------------------------------------------------------------

/** What starts a range's token: RFC 6901 escapes only `~0` and `~1`, so it is never data. */
export const JSON_TREE_VIEW_RANGE_TOKEN = '~r'

/** One RFC 6901 reference token: `~` as `~0`, `/` as `~1`. */
export function encodeJsonPointerToken(token: string | number): string {
  return String(token).replace(/~/g, '~0').replace(/\//g, '~1')
}

/**
 * The ranges an array of `length` members shows instead of them: `null` up to `threshold`;
 * otherwise ranges of `min(10 ** max(2, ceil(log10(length)) - 2), 10 ** (ceil(log10(length)) - 1))`
 * members: Firefox's sizes at the default threshold, and still a split below it.
 */
export function getJsonTreeViewRanges(
  length: number,
  threshold: number,
): JsonTreeViewRange[] | null {
  if (!(length > threshold)) {
    return null
  }
  const digits = Math.ceil(Math.log10(length))
  const size = Math.min(10 ** Math.max(2, digits - 2), 10 ** (digits - 1))
  if (size < 1 || size >= length) {
    return null
  }
  const ranges: JsonTreeViewRange[] = []
  for (let start = 0; start < length; start += size) {
    ranges.push({ start, end: Math.min(start + size, length) - 1 })
  }
  return ranges
}

function getRangeId(arrayId: string, range: JsonTreeViewRange) {
  return `${arrayId}/${JSON_TREE_VIEW_RANGE_TOKEN}${range.start}-${range.end}`
}

// ---------------------------------------------------------------------------------------------
// Nodes
// ---------------------------------------------------------------------------------------------

export type JsonTreeViewWarningKind = 'omitted' | 'map' | 'set' | 'typed array' | 'DOM node'

export interface JsonTreeViewNodesOptions {
  sortKeys?: JsonTreeViewSortKeys | undefined
  rangeThreshold?: number | undefined
  locale?: Intl.LocalesArgument | undefined
  labels?: JsonTreeViewLabels | undefined
  /** A member JSON cannot show as it is: a function or symbol, or a Map, Set, typed array or node. */
  onWarning?:
    | ((kind: JsonTreeViewWarningKind, path: readonly JsonTreeViewPathSegment[]) => void)
    | undefined
}

export interface JsonTreeViewNodes {
  /** The top-level nodes: the members of the value, or one keyless leaf. */
  roots: readonly JsonTreeViewNode[]
  /** The ids of `roots`, as the tree's items. */
  rootIds: readonly string[]
  /** The members of a container built so far or now; `undefined` for a leaf or an unknown id. */
  getChildren(id: string): readonly JsonTreeViewNode[] | undefined
  /** The ids of `getChildren(id)`. */
  getChildIds(id: string): readonly string[] | undefined
  /** Whether the node has members (a container that is not empty). */
  isContainer(id: string): boolean
  /** The node of an id built so far. */
  getNode(id: string): JsonTreeViewNode | undefined
  /** How many nodes were built. */
  readonly size: number
}

interface NodeRecord {
  node: JsonTreeViewNode
  /** The container whose members `getChildren` builds: the object, the array, or the range's array. */
  source: unknown
  /** The containers on the path, the node's own included when it is one. */
  ancestors: readonly object[]
  /** The array's id and path, for a range's members. */
  arrayId: string
  arrayPath: readonly JsonTreeViewPathSegment[]
  children?: JsonTreeViewNode[] | undefined
  childIds?: string[] | undefined
}

/** What JSON.stringify sees: a `toJSON` result for objects other than dates. */
function resolveValue(value: unknown, key: string | number): unknown {
  if (value !== null && typeof value === 'object' && !isDate(value)) {
    const toJSON = safeGet(value, 'toJSON')
    if (typeof toJSON === 'function') {
      try {
        return toJSON.call(value, String(key))
      } catch {
        return value
      }
    }
  }
  return value
}

function getUnsupportedKind(value: unknown): JsonTreeViewWarningKind | null {
  if (value === null || typeof value !== 'object') {
    return null
  }
  if (value instanceof Map || value instanceof WeakMap) {
    return 'map'
  }
  if (value instanceof Set || value instanceof WeakSet) {
    return 'set'
  }
  if (ArrayBuffer.isView(value)) {
    return 'typed array'
  }
  const candidate = value as { nodeType?: unknown; nodeName?: unknown }
  if (typeof candidate.nodeType === 'number' && typeof candidate.nodeName === 'string') {
    return 'DOM node'
  }
  return null
}

function getKeyComparer(
  sortKeys: JsonTreeViewSortKeys | undefined,
  locale: Intl.LocalesArgument | undefined,
) {
  if (!sortKeys) {
    return null
  }
  if (typeof sortKeys === 'function') {
    return sortKeys
  }
  return new Intl.Collator(locale as string | string[] | undefined, { numeric: true }).compare
}

/**
 * The nodes of a value, built lazily: `roots` at once, a container's members on the first
 * `getChildren` of its id, each kept by id. A value already on the node's ancestor path is a
 * `circular` leaf.
 */
export function createJsonTreeViewNodes(
  value: unknown,
  options: JsonTreeViewNodesOptions = {},
): JsonTreeViewNodes {
  const threshold = options.rangeThreshold ?? 100
  const labels = options.labels ?? DEFAULT_JSON_TREE_VIEW_LABELS
  const compareKeys = getKeyComparer(options.sortKeys, options.locale)
  const records = new Map<string, NodeRecord>()
  const onWarning = options.onWarning

  const createMember = (
    raw: unknown,
    key: string | number,
    parentId: string,
    parentPath: readonly JsonTreeViewPathSegment[],
    level: number,
    ancestors: readonly object[],
  ): NodeRecord => {
    const path = [...parentPath, key]
    if (isOmitted(raw)) {
      onWarning?.('omitted', path)
    }
    const resolved = resolveValue(raw, key)
    const kind = getUnsupportedKind(resolved)
    if (kind) {
      onWarning?.(kind, path)
    }
    const id = `${parentId}/${encodeJsonPointerToken(key)}`
    return createRecord(resolved, key, id, path, level, ancestors)
  }

  const createRecord = (
    resolved: unknown,
    key: string | number | null,
    id: string,
    path: readonly JsonTreeViewPathSegment[],
    level: number,
    ancestors: readonly object[],
  ): NodeRecord => {
    let type = getJsonTreeViewType(resolved)
    const objectValue = type === 'object' || type === 'array' ? (resolved as object) : null
    if (objectValue && ancestors.includes(objectValue)) {
      type = 'circular'
    }
    const count = type === 'circular' ? null : getMemberCount(resolved, type)
    if (type === 'object' && onWarning) {
      const omitted = safeKeys(resolved as object).find((member) =>
        isOmitted(safeGet(resolved, member)),
      )
      if (omitted !== undefined) {
        onWarning('omitted', [...path, omitted])
      }
    }
    const record: NodeRecord = {
      node: {
        id,
        type,
        key,
        value: resolved,
        path,
        level,
        count,
        range: null,
        text: getJsonTreeViewText(resolved, type, labels),
      },
      source: resolved,
      ancestors: objectValue && type !== 'circular' ? [...ancestors, objectValue] : ancestors,
      arrayId: id,
      arrayPath: path,
    }
    records.set(id, record)
    return record
  }

  const createRanges = (
    array: unknown[],
    ranges: JsonTreeViewRange[],
    offset: number,
    parent: NodeRecord,
  ): NodeRecord[] =>
    ranges.map((local) => {
      const range = { start: local.start + offset, end: local.end + offset }
      const id = getRangeId(parent.arrayId, range)
      const record: NodeRecord = {
        node: {
          id,
          type: 'range',
          key: null,
          value: array.slice(range.start, range.end + 1),
          path: parent.arrayPath,
          level: parent.node.level + 1,
          count: range.end - range.start + 1,
          range,
          text: '',
        },
        source: array,
        ancestors: parent.ancestors,
        arrayId: parent.arrayId,
        arrayPath: parent.arrayPath,
      }
      records.set(id, record)
      return record
    })

  const createArrayMembers = (
    array: unknown[],
    start: number,
    end: number,
    parent: NodeRecord,
  ): NodeRecord[] => {
    const ranges = getJsonTreeViewRanges(end - start + 1, threshold)
    if (ranges) {
      return createRanges(array, ranges, start, parent)
    }
    const members: NodeRecord[] = []
    for (let index = start; index <= end; index += 1) {
      members.push(
        createMember(
          safeGet(array, index),
          index,
          parent.arrayId,
          parent.arrayPath,
          parent.node.level + 1,
          parent.ancestors,
        ),
      )
    }
    return members
  }

  const buildChildren = (record: NodeRecord): NodeRecord[] => {
    const { node } = record
    if (node.type === 'range') {
      return createArrayMembers(
        record.source as unknown[],
        node.range!.start,
        node.range!.end,
        record,
      )
    }
    if (node.type === 'array') {
      const array = record.source as unknown[]
      return createArrayMembers(array, 0, array.length - 1, record)
    }
    const target = record.source as object
    const shown: string[] = []
    for (const key of safeKeys(target)) {
      if (!isOmitted(safeGet(target, key))) {
        shown.push(key)
      }
    }
    if (compareKeys) {
      shown.sort(compareKeys)
    }
    return shown.map((key) =>
      createMember(safeGet(target, key), key, node.id, node.path, node.level + 1, record.ancestors),
    )
  }

  const hasMembers = (node: JsonTreeViewNode) =>
    isJsonTreeViewContainerType(node.type) && (node.count ?? 0) > 0

  const getRecordChildren = (id: string) => {
    const record = records.get(id)
    if (!record || !hasMembers(record.node)) {
      return undefined
    }
    if (!record.children) {
      const built = buildChildren(record)
      record.children = built.map((entry) => entry.node)
      record.childIds = built.map((entry) => entry.node.id)
    }
    return record
  }

  const rootValue = resolveValue(value, '')
  const rootKind = getUnsupportedKind(rootValue)
  if (rootKind) {
    onWarning?.(rootKind, [])
  }
  const root = createRecord(rootValue, null, '', [], 0, [])
  let roots: readonly JsonTreeViewNode[]
  if (hasMembers(root.node)) {
    roots = getRecordChildren('')!.children!
  } else {
    root.node = { ...root.node, level: 1 }
    roots = [root.node]
  }
  const rootIds = roots.map((node) => node.id)

  return {
    roots,
    rootIds,
    getChildren: (id) => (roots[0]?.id === '' ? undefined : getRecordChildren(id)?.children),
    getChildIds: (id) => (roots[0]?.id === '' ? undefined : getRecordChildren(id)?.childIds),
    isContainer: (id) => {
      const node = records.get(id)?.node
      return Boolean(node && node.level > 0 && hasMembers(node))
    },
    getNode: (id) => {
      const node = records.get(id)?.node
      return node && node.level > 0 ? node : undefined
    },
    get size() {
      return records.size - (roots[0]?.id === '' ? 0 : 1)
    },
  }
}

/**
 * The ids of the containers with members up to `depth` (every one when omitted): what "expand
 * all" passes to `expanded`. Walks the value, so its cost is the containers it opens.
 */
export function getJsonTreeViewContainerIds(
  value: unknown,
  options: {
    depth?: number | undefined
    rangeThreshold?: number | undefined
    sortKeys?: JsonTreeViewSortKeys | undefined
    locale?: Intl.LocalesArgument | undefined
  } = {},
): string[] {
  const nodes = createJsonTreeViewNodes(value, options)
  const depth = options.depth ?? Infinity
  const ids: string[] = []
  const visit = (list: readonly JsonTreeViewNode[]) => {
    for (const node of list) {
      if (node.level > depth || !nodes.isContainer(node.id)) {
        continue
      }
      ids.push(node.id)
      visit(nodes.getChildren(node.id) ?? [])
    }
  }
  visit(nodes.roots)
  return ids
}

/** The containers open at first: up to `depth`, ranges never and nothing beneath one. */
export function getJsonTreeViewDefaultExpanded(nodes: JsonTreeViewNodes, depth: number): string[] {
  const ids: string[] = []
  const visit = (list: readonly JsonTreeViewNode[]) => {
    for (const node of list) {
      if (node.level > depth || node.type === 'range' || !nodes.isContainer(node.id)) {
        continue
      }
      ids.push(node.id)
      visit(nodes.getChildren(node.id) ?? [])
    }
  }
  visit(nodes.roots)
  return ids
}

// ---------------------------------------------------------------------------------------------
// Copy
// ---------------------------------------------------------------------------------------------

const CIRCULAR_JSON = '"[Circular]"'

function writeJson(
  value: unknown,
  key: string | number,
  stack: object[],
  indent: string,
): string | undefined {
  let current = value
  if (current !== null && typeof current === 'object') {
    const toJSON = safeGet(current, 'toJSON')
    if (typeof toJSON === 'function') {
      try {
        current = toJSON.call(current, String(key))
      } catch {
        current = undefined
      }
    }
  }
  switch (typeof current) {
    case 'string':
      return JSON.stringify(current)
    case 'number':
      return Number.isFinite(current) ? JSON.stringify(current) : 'null'
    case 'boolean':
      return String(current)
    case 'bigint':
      return String(current)
    case 'object':
      break
    default:
      return undefined
  }
  if (current === null) {
    return 'null'
  }
  const target = current as object
  if (stack.includes(target)) {
    return CIRCULAR_JSON
  }
  stack.push(target)
  const inner = `${indent}  `
  let result: string
  if (Array.isArray(target)) {
    const items: string[] = []
    for (let index = 0; index < target.length; index += 1) {
      items.push(`${inner}${writeJson(safeGet(target, index), index, stack, inner) ?? 'null'}`)
    }
    result = items.length === 0 ? '[]' : `[\n${items.join(',\n')}\n${indent}]`
  } else {
    const members: string[] = []
    for (const member of safeKeys(target)) {
      const written = writeJson(safeGet(target, member), member, stack, inner)
      if (written !== undefined) {
        members.push(`${inner}${JSON.stringify(member)}: ${written}`)
      }
    }
    result = members.length === 0 ? '{}' : `{\n${members.join(',\n')}\n${indent}}`
  }
  stack.pop()
  return result
}

/**
 * The text Ctrl/Cmd+C copies: a string raw, another leaf its text, a container (a range: its
 * slice) as JSON with a 2-space indent that holds bigints, dates and cycles and never throws.
 */
export function getJsonTreeViewCopyText(node: JsonTreeViewNode): string {
  switch (node.type) {
    case 'string':
      return node.value as string
    case 'object':
    case 'array':
    case 'range':
      return writeJson(node.value, node.key ?? '', [], '') ?? ''
    default:
      return node.text
  }
}

// ---------------------------------------------------------------------------------------------
// Path
// ---------------------------------------------------------------------------------------------

function escapeNormalizedName(name: string) {
  let result = ''
  for (const char of name) {
    const code = char.charCodeAt(0)
    switch (char) {
      case '\\':
        result += '\\\\'
        break
      case "'":
        result += "\\'"
        break
      case '\b':
        result += '\\b'
        break
      case '\t':
        result += '\\t'
        break
      case '\n':
        result += '\\n'
        break
      case '\f':
        result += '\\f'
        break
      case '\r':
        result += '\\r'
        break
      default:
        result += code < 0x20 ? `\\u${code.toString(16).padStart(4, '0')}` : char
    }
  }
  return result
}

/** The RFC 9535 Normalized Path of a node's path: `$['data']['items'][0]`. */
export function formatJsonTreeViewPath(path: readonly JsonTreeViewPathSegment[]): string {
  let result = '$'
  for (const segment of path) {
    result += typeof segment === 'number' ? `[${segment}]` : `['${escapeNormalizedName(segment)}']`
  }
  return result
}

// ---------------------------------------------------------------------------------------------
// Search
// ---------------------------------------------------------------------------------------------

function lower(text: string, locale: Intl.LocalesArgument | undefined) {
  return text.toLocaleLowerCase(locale as string | string[] | undefined)
}

/** The text of a node a search reads as its value: a string without quotes; `null` for others. */
function getSearchValueText(node: JsonTreeViewNode): string | null {
  if (!PRIMITIVE_TYPES.has(node.type)) {
    return null
  }
  return node.type === 'string' ? (node.value as string) : node.text
}

function getSearchKeyText(node: JsonTreeViewNode): string | null {
  return node.range || node.key === null ? null : String(node.key)
}

/**
 * Whether a node matches a search: its key (`keys`) or its primitive's text (`values`), both
 * lower-cased in `locale`, contains the query. A range or a keyless root matches by value only.
 */
export function matchJsonTreeViewNode(
  node: JsonTreeViewNode,
  query: string,
  target: JsonTreeViewQueryTarget = 'all',
  locale?: Intl.LocalesArgument,
): boolean {
  if (query === '') {
    return false
  }
  const needle = lower(query, locale)
  if (target !== 'values') {
    const key = getSearchKeyText(node)
    if (key !== null && lower(key, locale).includes(needle)) {
      return true
    }
  }
  if (target !== 'keys') {
    const text = getSearchValueText(node)
    if (text !== null && lower(text, locale).includes(needle)) {
      return true
    }
  }
  return false
}

/**
 * Where the query occurs in `text`, case-insensitively in `locale`, as `[start, end)` offsets of
 * `text` itself, even where lower-casing changes a character's length.
 */
export function getJsonTreeViewMatchRanges(
  text: string,
  query: string,
  locale?: Intl.LocalesArgument,
): Array<{ start: number; end: number }> {
  if (query === '' || text === '') {
    return []
  }
  const lowered = lower(text, locale)
  const starts: number[] = []
  const ends: number[] = []
  let offset = 0
  for (const [char] of text.matchAll(/.\p{M}*/gsu)) {
    const part = lower(char, locale)
    for (let index = 0; index < part.length; index += 1) {
      starts.push(offset)
      ends.push(offset + char.length)
    }
    offset += char.length
  }
  const needle = lower(query, locale)
  const ranges: Array<{ start: number; end: number }> = []
  let from = 0
  while (needle.length > 0) {
    const found = lowered.indexOf(needle, from)
    if (found === -1) {
      break
    }
    const last = found + needle.length - 1
    ranges.push({ start: starts[found], end: ends[last] })
    from = found + needle.length
  }
  return ranges
}

/** The marks of a node's Key: where a `keys` search matches its key. */
export function getJsonTreeViewKeyMatchRanges(
  node: JsonTreeViewNode,
  query: string,
  target: JsonTreeViewQueryTarget = 'all',
  locale?: Intl.LocalesArgument,
) {
  const key = getSearchKeyText(node)
  if (target === 'values' || key === null) {
    return []
  }
  return getJsonTreeViewMatchRanges(key, query, locale)
}

/** The marks of a node's Value, in its text: inside a string's quotes. */
export function getJsonTreeViewValueMatchRanges(
  node: JsonTreeViewNode,
  query: string,
  target: JsonTreeViewQueryTarget = 'all',
  locale?: Intl.LocalesArgument,
) {
  if (target === 'keys' || !PRIMITIVE_TYPES.has(node.type)) {
    return []
  }
  if (node.type === 'string') {
    const value = node.value as string
    const ranges = getJsonTreeViewMatchRanges(value, query, locale)
    if (!ranges.length) return ranges
    const offsets = [1]
    let raw = 0
    let displayed = 1
    for (const char of value) {
      raw += char.length
      displayed += JSON.stringify(char).length - 2
      offsets[raw] = displayed
    }
    return ranges.map(({ start, end }) => ({ start: offsets[start], end: offsets[end] }))
  }
  return getJsonTreeViewMatchRanges(node.text, query, locale)
}

/** `text` cut at the ranges: the pieces in order, each marked or not. */
export function splitJsonTreeViewText(
  text: string,
  ranges: ReadonlyArray<{ start: number; end: number }>,
): Array<{ text: string; match: boolean }> {
  if (ranges.length === 0) {
    return [{ text, match: false }]
  }
  const pieces: Array<{ text: string; match: boolean }> = []
  let at = 0
  for (const range of ranges) {
    if (range.start > at) {
      pieces.push({ text: text.slice(at, range.start), match: false })
    }
    pieces.push({ text: text.slice(range.start, range.end), match: true })
    at = range.end
  }
  if (at < text.length) {
    pieces.push({ text: text.slice(at), match: false })
  }
  return pieces
}

// ---------------------------------------------------------------------------------------------
// State attributes and warnings
// ---------------------------------------------------------------------------------------------

/** The Key's `data-index` for an array member (index 0 included). */
export const jsonTreeViewKeyStateAttributes = {
  index: (value: number | null) => (value == null ? null : { 'data-index': String(value) }),
}

/** The id suffix of a type's description, rendered once per Root. */
export function getJsonTreeViewDescriptionId(rootId: string, type: JsonTreeViewType) {
  return `${rootId}-t-${type}`
}

export const JSON_TREE_VIEW_NO_TEMPLATE_WARNING =
  'JsonTreeView.Root needs a children function that renders each node. Without it no row ' +
  'is rendered. Pass `(node) => <JsonTreeView.Item node={node}>…</JsonTreeView.Item>`.'

export const JSON_TREE_VIEW_NO_NODE_WARNING =
  'JsonTreeView.Item needs a `node`. Without it the item has no place in the tree. Pass the ' +
  "node the Root's children function received."

/** The warning of a member JSON cannot show (`omitted`) or shows without its entries. */
export function getJsonTreeViewValueWarning(
  kind: JsonTreeViewWarningKind,
  path: readonly JsonTreeViewPathSegment[],
) {
  const at = formatJsonTreeViewPath(path)
  if (kind === 'omitted') {
    return (
      `JsonTreeView left out a function or symbol at ${at}. JSON cannot hold one, so it is not ` +
      'shown. Convert it before passing the value if it should be shown.'
    )
  }
  return (
    `JsonTreeView received a ${kind === 'map' ? 'Map' : kind === 'set' ? 'Set' : kind} at ${at}. ` +
    'It shows as a plain object without its entries. Convert it with `Object.fromEntries` or ' +
    '`Array.from` first.'
  )
}
