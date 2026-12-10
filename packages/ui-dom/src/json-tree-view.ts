import type { PartTree } from '@hamur/ui-core/primitive/index'
import {
  JSON_TREE_VIEW_NO_NODE_WARNING,
  JSON_TREE_VIEW_NO_TEMPLATE_WARNING,
  JSON_TREE_VIEW_TYPES,
  createJsonTreeViewNodes,
  getJsonTreeViewCopyText,
  getJsonTreeViewCountLabel,
  getJsonTreeViewDefaultExpanded,
  getJsonTreeViewDescriptionId,
  getJsonTreeViewKeyMatchRanges,
  getJsonTreeViewKeyText,
  getJsonTreeViewLabels,
  getJsonTreeViewMatchAnnouncement,
  getJsonTreeViewValueMatchRanges,
  getJsonTreeViewValueWarning,
  isJsonTreeViewContainerType,
  matchJsonTreeViewNode,
  splitJsonTreeViewText,
} from '@hamur/ui-core'
import type {
  ClipboardFailure,
  JsonTreeViewCopyDetails,
  JsonTreeViewLabels,
  JsonTreeViewLabelsInput,
  JsonTreeViewNode,
  JsonTreeViewNodes,
  JsonTreeViewQueryTarget,
  JsonTreeViewSortKeys,
  JsonTreeViewWarningKind,
  Props,
  TreeLabels,
} from '@hamur/ui-core'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import {
  getClipboardWriteFailure,
  isClipboardWriteSupported,
  writeClipboardValue,
} from './clipboard'
import { isEditableTarget } from './editable-target'
import { Timeout } from './popups/timeout'
import {
  createTreeApi,
  treeGroupPrimitive,
  treeGroupTags,
  treeOptions,
  treeOptionsOf,
  treeSlots,
  treeState,
} from './tree'
import type {
  TreeApi,
  TreeBox,
  TreeControllerParams,
  TreeItemRow,
  TreeOptions,
  TreeView,
} from './tree'
import { defineOptions, definePrimitive, fieldControl, opt } from '@hamur/ui-core/primitive/index'
import type { Context, PartContext, ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { keysAfterRows } from './keys-after-rows'

/**
 * The DOM glue of JSON Tree View on top of Tree's controller: the nodes of the current value as
 * Tree's `items` (built through the open containers only), the search as Tree's filter, the
 * Ctrl/Cmd+C copy of the focused item with its announcement, the debounced match count, the type
 * descriptions and the parts' texts and marks. The adapters render Tree's parts with these.
 */

/** How long after the query last changed the match count is read. */
export const JSON_TREE_VIEW_MATCH_DELAY = 300

export interface JsonTreeViewControllerParams {
  value: unknown
  sortKeys: JsonTreeViewSortKeys
  rangeThreshold: number
  locale?: Intl.LocalesArgument | undefined
  query: string
  queryTarget: JsonTreeViewQueryTarget
  copyable: boolean
  getCopyText?: ((node: JsonTreeViewNode) => string) | undefined
  onItemCopy?: ((details: JsonTreeViewCopyDetails) => void) | undefined
  onMatchCountChange?: ((count: number) => void) | undefined
  /** The highlighted node; `null` only once that node is no longer rendered, not on blur. */
  onHighlightChange?: ((node: JsonTreeViewNode | null) => void) | undefined
  labels: JsonTreeViewLabels
  /** The adapter's id of the Root, the descriptions' ids start with it. */
  id: string | undefined
  /** Whether Tree renders the item with this id now (a visible row). */
  isRendered(id: string): boolean
  /** The focused item's id (Tree's highlighted value). */
  getHighlightedId(): unknown
  /** The number of items that match the query (Tree's filter). */
  getMatchCount(): number
  /** Writes into Tree's status region. */
  announce(text: string): void
  /** Empties Tree's status region: a cleared query leaves no match count read. */
  clearStatus?: (() => void) | undefined
}

/** The params JSON Tree View gives Tree's controller. */
export type JsonTreeViewTreeParams = Pick<
  TreeControllerParams,
  'items' | 'getItemChildren' | 'isItemBranch' | 'itemToStringLabel' | 'getFilter' | 'modelScope'
> & { selectable: false }

/** A piece of a Key's or Value's text: matched pieces render in a `mark`. */
export interface JsonTreeViewTextPiece {
  text: string
  match: boolean
}

interface NodesCache {
  key: unknown[]
  nodes: JsonTreeViewNodes
  treeParams: JsonTreeViewTreeParams
}

export class JsonTreeViewController {
  private cache: NodesCache | null = null
  private matcher: {
    key: unknown[]
    match: (text: string, query: string, value: unknown) => boolean
  } | null = null
  private warned = new Set<JsonTreeViewWarningKind>()
  private root: HTMLElement | null = null
  private matchTimeout = new Timeout()
  private lastQuery = ''
  private lastQueryTarget: JsonTreeViewQueryTarget | null = null
  private highlighted: JsonTreeViewNode | null = null
  private disposed = false

  constructor(private readonly getParams: () => JsonTreeViewControllerParams) {}

  // -------------------------------------------------------------------------------------------
  // Nodes
  // -------------------------------------------------------------------------------------------

  /** The nodes of the current value, rebuilt when the value or a build option changes. */
  getNodes(): JsonTreeViewNodes {
    return this.getCache().nodes
  }

  private getCache(): NodesCache {
    const params = this.getParams()
    const key = [params.value, params.sortKeys, params.rangeThreshold, params.locale, params.labels]
    if (this.cache && key.every((entry, index) => Object.is(entry, this.cache!.key[index]))) {
      return this.cache
    }
    const nodes = createJsonTreeViewNodes(params.value, {
      sortKeys: params.sortKeys,
      rangeThreshold: params.rangeThreshold,
      locale: params.locale,
      labels: params.labels,
      onWarning: (kind, path) => this.warnValue(kind, path),
    })
    const treeParams: JsonTreeViewTreeParams = {
      items: nodes.rootIds,
      getItemChildren: (id: string) => nodes.getChildIds(id),
      isItemBranch: (id: string) => nodes.isContainer(id),
      itemToStringLabel: (id: string) => {
        const node = nodes.getNode(id)
        if (!node) {
          return ''
        }
        return getJsonTreeViewKeyText(node, this.getParams().labels) ?? node.text
      },
      getFilter: () => {
        const current = this.getParams()
        return current.query === '' ? null : { query: current.query, match: this.getMatcher() }
      },
      modelScope: 'open',
      selectable: false,
    }
    this.cache = { key, nodes, treeParams }
    return this.cache
  }

  private getMatcher() {
    const params = this.getParams()
    const nodes = this.getNodes()
    const key = [nodes, params.queryTarget, params.locale]
    if (this.matcher && key.every((entry, index) => Object.is(entry, this.matcher!.key[index]))) {
      return this.matcher.match
    }
    const { queryTarget, locale } = params
    const match = (_text: string, query: string, id: unknown) => {
      const node = nodes.getNode(id as string)
      return node ? matchJsonTreeViewNode(node, query, queryTarget, locale) : false
    }
    this.matcher = { key, match }
    return match
  }

  private warnValue(kind: JsonTreeViewWarningKind, path: readonly (string | number)[]) {
    if (process.env.NODE_ENV === 'production' || this.warned.has(kind)) {
      return
    }
    this.warned.add(kind)
    warn(getJsonTreeViewValueWarning(kind, path))
  }

  /** What Tree's controller takes from the value: items, children, labels, the filter. */
  getTreeParams(): JsonTreeViewTreeParams {
    return this.getCache().treeParams
  }

  /** The node of an id (a Tree item value). */
  getNode(id: unknown): JsonTreeViewNode | undefined {
    return typeof id === 'string' ? this.getNodes().getNode(id) : undefined
  }

  /** The members of a node, as the Group renders them. */
  getChildren(node: JsonTreeViewNode): readonly JsonTreeViewNode[] {
    return this.getNodes().getChildren(node.id) ?? []
  }

  /** The ids open at first: containers up to `depth`, never a range. */
  getDefaultExpanded(depth: number): string[] {
    return getJsonTreeViewDefaultExpanded(this.getNodes(), depth)
  }

  /** Whether the query is not empty. */
  isFiltering() {
    return this.getParams().query !== ''
  }

  /** Whether a query matches nothing: the Empty part shows. */
  isEmpty() {
    return this.isFiltering() && this.getParams().getMatchCount() === 0
  }

  // -------------------------------------------------------------------------------------------
  // Texts and props
  // -------------------------------------------------------------------------------------------

  /** The Key's text, `null` for a keyless node. */
  getKeyText(node: JsonTreeViewNode) {
    return getJsonTreeViewKeyText(node, this.getParams().labels)
  }

  /** The Count's text, empty for a leaf. */
  getCountText(node: JsonTreeViewNode) {
    const params = this.getParams()
    return getJsonTreeViewCountLabel(node, params.labels, params.locale)
  }

  /** The Key's text cut at the query's matches. */
  getKeyPieces(node: JsonTreeViewNode): JsonTreeViewTextPiece[] {
    const text = this.getKeyText(node) ?? ''
    const params = this.getParams()
    if (params.query === '') {
      return [{ text, match: false }]
    }
    return splitJsonTreeViewText(
      text,
      getJsonTreeViewKeyMatchRanges(node, params.query, params.queryTarget, params.locale),
    )
  }

  /** The Value's text cut at the query's matches. */
  getValuePieces(node: JsonTreeViewNode): JsonTreeViewTextPiece[] {
    const params = this.getParams()
    if (params.query === '') {
      return [{ text: node.text, match: false }]
    }
    return splitJsonTreeViewText(
      node.text,
      getJsonTreeViewValueMatchRanges(node, params.query, params.queryTarget, params.locale),
    )
  }

  /** The id of the description of a type. */
  getDescriptionId(node: JsonTreeViewNode) {
    const { id } = this.getParams()
    return id ? getJsonTreeViewDescriptionId(id, node.type) : undefined
  }

  /** An Item's `aria-describedby`: the app's, then its type's description. */
  getItemDescribedBy(node: JsonTreeViewNode, own: string | undefined) {
    const tokens = [own, this.getDescriptionId(node)].filter((token): token is string =>
      Boolean(token?.trim()),
    )
    return tokens.length > 0 ? tokens.join(' ') : undefined
  }

  /** The tree element's props: `aria-keyshortcuts` while copyable. */
  getRootProps(): Props {
    return this.getParams().copyable ? { 'aria-keyshortcuts': 'Control+C Meta+C' } : {}
  }

  /** The hidden element after the status region that holds one description per type. */
  getDescriptionsProps(): Props {
    return { hidden: true }
  }

  /** The descriptions, in the order of `JsonTreeViewType`. */
  getDescriptions(): Array<{ id: string | undefined; type: string; text: string }> {
    const { id, labels } = this.getParams()
    return JSON_TREE_VIEW_TYPES.map((type) => ({
      id: id ? getJsonTreeViewDescriptionId(id, type) : undefined,
      type,
      text: labels.types[type],
    }))
  }

  // -------------------------------------------------------------------------------------------
  // Copy
  // -------------------------------------------------------------------------------------------

  /** Registers the tree element: its `keydown` copies the focused item. */
  setRootElement(element: HTMLElement | null) {
    if (element === this.root) {
      return
    }
    this.root?.removeEventListener('keydown', this.handleKeyDown)
    this.root = element
    if (element) {
      this.disposed = false
      element.addEventListener('keydown', this.handleKeyDown)
    }
  }

  /**
   * Ctrl+C or Meta+C on a focused item copies its text in the same `keydown`, unless text is
   * selected inside the tree or the key comes from an editable element.
   */
  handleKeyDown = (event: KeyboardEvent) => {
    const params = this.getParams()
    if (
      !params.copyable ||
      event.defaultPrevented ||
      event.key.toLowerCase() !== 'c' ||
      !(event.ctrlKey || event.metaKey) ||
      event.altKey ||
      event.shiftKey
    ) {
      return
    }
    const target = getTarget(event) as Element | null
    const item = target?.closest?.('[role="treeitem"]') as HTMLElement | null | undefined
    if (!item || !this.root || !contains(this.root, item) || isEditableTarget(target, item)) {
      return
    }
    if (this.hasSelectionInside()) {
      return
    }
    const node = this.getNode(params.getHighlightedId())
    if (!node) {
      return
    }
    event.preventDefault()
    this.copy(node, ownerWindow(this.root))
  }

  private hasSelectionInside() {
    const root = this.root
    const selection = root ? ownerDocument(root).getSelection?.() : null
    if (!root || !selection || selection.isCollapsed || selection.rangeCount === 0) {
      return false
    }
    return (
      contains(root, selection.anchorNode as Element | null) ||
      contains(root, selection.focusNode as Element | null)
    )
  }

  private copy(node: JsonTreeViewNode, win: Window) {
    const params = this.getParams()
    let text: string
    try {
      text = params.getCopyText ? params.getCopyText(node) : getJsonTreeViewCopyText(node)
    } catch {
      this.settle(node, '', 'value-error')
      return
    }
    if (!isClipboardWriteSupported(win)) {
      this.settle(node, text, 'unsupported')
      return
    }
    writeClipboardValue(win, text).then(
      () => this.settle(node, text, null),
      (rejection) => this.settle(node, text, getClipboardWriteFailure(rejection).failure),
    )
  }

  private settle(node: JsonTreeViewNode, text: string, failure: ClipboardFailure | null) {
    if (this.disposed) {
      return
    }
    const params = this.getParams()
    params.announce(failure ? params.labels.copyFailed : params.labels.copied)
    params.onItemCopy?.({ node, text, failure })
  }

  // -------------------------------------------------------------------------------------------
  // Match count
  // -------------------------------------------------------------------------------------------

  // -------------------------------------------------------------------------------------------
  // Highlight
  // -------------------------------------------------------------------------------------------

  /** Tree's `onHighlightChange`: its `null` on blur is dropped, so the last node stays. */
  handleHighlightChange = (value: unknown) => {
    if (value == null) {
      return
    }
    const node = this.getNode(value)
    if (node) {
      this.reportHighlight(node)
    }
  }

  private reportHighlight(node: JsonTreeViewNode | null) {
    if (node === this.highlighted) {
      return
    }
    this.highlighted = node
    this.getParams().onHighlightChange?.(node)
  }

  private syncHighlight() {
    const current = this.highlighted
    if (!current) {
      return
    }
    if (!this.getParams().isRendered(current.id)) {
      this.reportHighlight(null)
      return
    }
    this.reportHighlight(this.getNode(current.id) ?? null)
  }

  /**
   * Call after every render: the highlighted node is reported `null` once it is no longer
   * rendered, or again when a new value rebuilt it; a changed query or `queryTarget` restarts the count, which is
   * announced and reported `JSON_TREE_VIEW_MATCH_DELAY` after the last change; a cleared query empties the status.
   */
  sync() {
    if (!this.disposed) {
      this.syncHighlight()
    }
    const { query, queryTarget } = this.getParams()
    const previousTarget = this.lastQueryTarget
    this.lastQueryTarget = queryTarget
    const targetChanged = previousTarget !== null && previousTarget !== queryTarget
    if (query === this.lastQuery && !(targetChanged && query !== '')) {
      return
    }
    this.lastQuery = query
    this.matchTimeout.clear()
    if (query === '') {
      this.getParams().clearStatus?.()
      return
    }
    this.matchTimeout.start(JSON_TREE_VIEW_MATCH_DELAY, () => {
      const current = this.getParams()
      if (current.query === '') {
        return
      }
      const count = current.getMatchCount()
      current.announce(getJsonTreeViewMatchAnnouncement(count, current.labels, current.locale))
      current.onMatchCountChange?.(count)
    })
  }

  /** Removes the `keydown` listener and the timer; a pending copy no longer reports. */
  dispose() {
    this.disposed = true
    this.matchTimeout.clear()
    this.setRootElement(null)
  }
}

// ---------------------------------------------------------------------------------------------
// Development warnings
// ---------------------------------------------------------------------------------------------

/** The development warnings of the parts: a Root without a template, an Item without a node. */
export function checkJsonTreeViewParts(options: {
  part: 'Root' | 'Item'
  /** The Root's children (a function) or the Item's `node`. */
  value: unknown
}) {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  if (options.part === 'Root' && typeof options.value !== 'function') {
    warn(JSON_TREE_VIEW_NO_TEMPLATE_WARNING)
  }
  if (options.part === 'Item' && options.value == null) {
    warn(JSON_TREE_VIEW_NO_NODE_WARNING)
  }
}

// ---------------------------------------------------------------------------------------------
// The primitive
// ---------------------------------------------------------------------------------------------
const jsonTreeViewOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.value<unknown>(),
  expanded: treeOptions.expanded,
  defaultExpandedDepth: /* @__PURE__ */ opt.number({ default: 1 }),
  sortKeys: /* @__PURE__ */ opt.value<JsonTreeViewSortKeys>({ default: false }),
  rangeThreshold: /* @__PURE__ */ opt.number({ default: 100 }),
  query: /* @__PURE__ */ opt.string({ default: '' }),
  queryTarget: /* @__PURE__ */ opt.enum(['all', 'keys', 'values'] as const, {
    default: 'all',
  }),
  onMatchCountChange: /* @__PURE__ */ opt.callback<(count: number) => void>(),
  copyable: /* @__PURE__ */ opt.boolean({ default: true }),
  getCopyText: /* @__PURE__ */ opt.callback<(node: JsonTreeViewNode) => string>(),
  onItemCopy: /* @__PURE__ */ opt.callback<(details: JsonTreeViewCopyDetails) => void>(),
  onHighlightChange: /* @__PURE__ */ opt.callback<(node: JsonTreeViewNode | null) => void>(),
  virtualized: /* @__PURE__ */ opt.boolean({ default: false }),
  /** Virtualized only: navigation is about to focus the row of a node id, maybe not mounted. */
  onItemHighlighted: treeOptions.onItemHighlighted,
  loopFocus: /* @__PURE__ */ opt.boolean({ default: false }),
  labels: /* @__PURE__ */ opt.value<(JsonTreeViewLabelsInput & Partial<TreeLabels>) | undefined>(),
  /** The renderer's text direction. */
  direction: treeOptions.direction,
  /** The base of the descriptions' ids: the Root's `id`, or one the renderer generates. */
  baseId: /* @__PURE__ */ opt.string({ internal: true }),
})

export type JsonTreeViewOptions = ResolvedOptions<typeof jsonTreeViewOptions>

/** JSON Tree View's part of the tree's box: its controller and the options it reads. */
export interface JsonTreeViewBox extends TreeBox {
  json: JsonTreeViewController
  raw: () => JsonTreeViewOptions
  status: HTMLElement | null
}

export interface JsonTreeViewView extends TreeView {
  readonly box: JsonTreeViewBox
}

export interface JsonTreeViewApi extends TreeApi {
  readonly json: JsonTreeViewController
  /** The node of a Tree item value (an Item's row value). */
  getNode(id: unknown): JsonTreeViewNode | undefined
  /** Whether a node shows under the query: a match or an ancestor of one. */
  isShown(id: string): boolean
  /** The top-level nodes that show. */
  getRoots(): JsonTreeViewNode[]
  /** The members of a node that show, as its Group renders them. */
  getMembers(node: JsonTreeViewNode): JsonTreeViewNode[]
  /** The hidden descriptions after the status region, one per type. */
  getDescriptions(): Array<{ id: string | undefined; type: string; text: string }>
  /** The labels in use: the Empty part's text is `noMatches`. */
  getLabels(): JsonTreeViewLabels
  /** Gives the controller the tree element (its copy) and syncs it after each change. */
  attachJson(element: HTMLElement): () => void
}

const DEFAULT_JSON_LABELS = /* @__PURE__ */ getJsonTreeViewLabels(undefined)
const jsonLabelCache = new WeakMap<object, JsonTreeViewLabels>()
const jsonLabelsOf = (labels: JsonTreeViewLabelsInput | undefined) => {
  if (!labels) return DEFAULT_JSON_LABELS
  let merged = jsonLabelCache.get(labels)
  if (!merged) jsonLabelCache.set(labels, (merged = getJsonTreeViewLabels(labels)))
  return merged
}

const TREE_OPTION_DEFAULTS = /* @__PURE__ */ (() => {
  const defaults: Record<string, unknown> = {}
  for (const key in treeOptions) {
    defaults[key] = (treeOptions as Record<string, { default?: unknown }>)[key].default
  }
  return defaults
})()

function jsonParamsOf(box: JsonTreeViewBox, tree: JsonTreeViewTreeLinks) {
  return (): JsonTreeViewControllerParams => {
    const options = box.raw()
    return {
      value: options.value,
      sortKeys: options.sortKeys,
      rangeThreshold: options.rangeThreshold,
      query: options.query ?? '',
      queryTarget: options.queryTarget,
      copyable: options.copyable,
      getCopyText: options.getCopyText,
      onItemCopy: options.onItemCopy,
      onMatchCountChange: options.onMatchCountChange,
      onHighlightChange: options.onHighlightChange,
      labels: jsonLabelsOf(options.labels),
      id: options.baseId,
      ...tree,
    }
  }
}

type JsonTreeViewTreeLinks = Pick<
  JsonTreeViewControllerParams,
  'isRendered' | 'getHighlightedId' | 'getMatchCount' | 'announce' | 'clearStatus'
>

const treeLinksOf = (box: JsonTreeViewBox): JsonTreeViewTreeLinks => ({
  isRendered: (id) => box.controller?.getRows().some((row) => row.value === id) ?? false,
  getHighlightedId: () => box.controller?.getHighlightedValue(),
  getMatchCount: () => box.controller?.getFilter()?.count ?? 0,
  announce: (text) => box.controller?.announce(text),
  clearStatus: () => {
    if (box.status) box.status.textContent = ''
  },
})

const jsonTreeViewState = (options: JsonTreeViewOptions) => {
  const state = treeState(options as never)
  const box = state.box as JsonTreeViewBox
  box.raw = () => options
  box.status = null
  box.json = new JsonTreeViewController(jsonParamsOf(box, treeLinksOf(box)))
  // Read on each of the tree's reads of its params: compared field by field, no allocation.
  let adapted: TreeOptions | undefined
  let last: unknown[] = []
  box.adapt = (_, given: JsonTreeViewOptions) => {
    const { value, sortKeys, rangeThreshold, labels, virtualized, loopFocus, direction, query } =
      given
    const { onItemHighlighted } = given
    void given.queryTarget
    if (
      adapted &&
      value === last[0] &&
      sortKeys === last[1] &&
      rangeThreshold === last[2] &&
      labels === last[3] &&
      virtualized === last[4] &&
      loopFocus === last[5] &&
      direction === last[6] &&
      query === last[7] &&
      onItemHighlighted === last[8]
    ) {
      return adapted
    }
    last = [
      value,
      sortKeys,
      rangeThreshold,
      labels,
      virtualized,
      loopFocus,
      direction,
      query,
      onItemHighlighted,
    ]
    adapted = {
      ...TREE_OPTION_DEFAULTS,
      ...box.json.getTreeParams(),
      virtualized,
      loopFocus,
      labels: labels as Partial<TreeLabels> | undefined,
      direction,
      query,
      onItemHighlighted,
      onHighlightChange: box.json.handleHighlightChange,
    } as TreeOptions
    return adapted
  }
  let initial: readonly unknown[] | undefined
  box.defaultExpanded = () =>
    (initial ??= box.json.getDefaultExpanded(box.raw().defaultExpandedDepth))
  return state
}

/** The JSON controller, read so a part evaluates again when the tree or the options change. */
function jsonOf(state: JsonTreeViewView, options: JsonTreeViewOptions) {
  void [state.revision, state.expanded, state.mounted, state.hostActive]
  treeOptionsOf(state, options as never)
  return state.box.json
}

const jsonApis = new WeakMap<object, JsonTreeViewApi>()

const jsonTreeViewApi = (context: Context<any, any>): JsonTreeViewApi => {
  let api = jsonApis.get(context.instance)
  if (api) return api
  const box = (context.state as JsonTreeViewView).box
  const tree = createTreeApi(context)
  const { json } = box
  const isShown = (id: string) => {
    const filter = tree.controller.getFilter()
    if (!filter?.active) return true
    const node = tree.controller.getModel().find(id)
    return node ? filter.shown.has(node) : false
  }
  api = {
    ...tree,
    json,
    getNode: (id) => json.getNode(id),
    isShown,
    getRoots: () => json.getNodes().roots.filter((node) => isShown(node.id)),
    getMembers: (node) => json.getChildren(node).filter((member) => isShown(member.id)),
    getDescriptions: () => json.getDescriptions(),
    getLabels: () => jsonLabelsOf(box.raw().labels),
    attachJson(element) {
      const { instance } = context
      json.setRootElement(element)
      let stopped = false
      const sync = () => {
        if (!stopped) json.sync()
      }
      sync()
      // Once the commit of a change ended: the rows it reads are mounted.
      const stop = instance.watch((tracker) => {
        const view = instance.view(tracker)
        const state = view.state as JsonTreeViewView
        const options = view.options as JsonTreeViewOptions
        void [state.revision, state.expanded, state.mounted]
        void [options.value, options.query, options.queryTarget, options.sortKeys, options.labels]
        queueMicrotask(sync)
      })
      return () => {
        stopped = true
        stop()
        json.dispose()
      }
    },
  }
  jsonApis.set(context.instance, api)
  return api
}

type JsonItemProps = { node?: JsonTreeViewNode | undefined; [key: string]: unknown }

/** An Item's props as Tree's item reads them: its node's id as `value`, its key as `label`. */
const itemProps = new WeakMap<object, JsonItemProps>()
const itemPropsOf = (state: JsonTreeViewView, props: JsonItemProps) => {
  const { node } = props
  if (!node) return props
  let mapped = itemProps.get(props)
  if (!mapped || mapped.node !== node) {
    mapped = { ...props, value: node.id, label: state.box.json.getKeyText(node) ?? node.text }
    itemProps.set(props, mapped)
  }
  return mapped
}

type AnySlot = Record<string, any>
type Fn = (...args: any[]) => any

/** Tree's item slot reading an Item's `node` (`itemPropsOf`), its public props the node's. */
function jsonItemSlot(base: AnySlot): AnySlot {
  const wrap = (fn: Fn) => (state: any, options: any, props: any) =>
    fn(state, options, itemPropsOf(state, props))
  const partOf = (part: PartContext) =>
    Object.create(part, {
      props: { get: () => itemPropsOf(part.state as JsonTreeViewView, part.props) },
    }) as PartContext
  const map = (record: Record<string, any> | undefined, fn: (entry: any) => any) =>
    record && Object.fromEntries(Object.entries(record).map(([key, entry]) => [key, fn(entry)]))
  const props: Record<string, unknown> = {}
  for (const [key, descriptor] of Object.entries(base.props as Record<string, object>)) {
    props[key] = key === 'key' ? descriptor : { ...descriptor, internal: true }
  }
  return {
    ...base,
    props: { ...props, node: /* @__PURE__ */ opt.value<JsonTreeViewNode>() },
    attrs: map(base.attrs, (entry) => (typeof entry === 'function' ? wrap(entry) : entry)),
    on: map(
      base.on,
      (handler: Fn) => (event: Event, part: PartContext) => handler(event, partOf(part)),
    ),
    bind: (el: Element, part: PartContext) => base.bind(el, partOf(part)),
    state: wrap(base.state),
  }
}

/** A slot of Tree's with more attributes, state and work on bind. */
function withSlot(base: AnySlot, extra: AnySlot): AnySlot {
  return {
    ...base,
    ...extra,
    props: { ...base.props, ...extra.props },
    attrs: { ...base.attrs, ...extra.attrs },
    state:
      base.state && extra.state
        ? (state: any, options: any, props: any) => ({
            ...base.state(state, options, props),
            ...extra.state(state, options, props),
          })
        : (extra.state ?? base.state),
    bind:
      base.bind && extra.bind
        ? (el: Element, part: PartContext) => {
            const first = base.bind(el, part)
            const second = extra.bind(el, part)
            return () => {
              second?.()
              first?.()
            }
          }
        : (extra.bind ?? base.bind),
  }
}

type RowProps = { row?: TreeItemRow | undefined }
const jsonFlag = (value: unknown) => (value ? '' : undefined)
const rowProps = () => ({
  key: /* @__PURE__ */ opt.value<string>({ internal: true }),
  row: /* @__PURE__ */ opt.value<TreeItemRow | undefined>({ internal: true }),
})
const nodeOf = (state: JsonTreeViewView, options: JsonTreeViewOptions, props: RowProps) =>
  props.row ? jsonOf(state, options).getNode(props.row.value) : undefined
const typeOf = (state: JsonTreeViewView, options: JsonTreeViewOptions, props: RowProps) =>
  nodeOf(state, options, props)?.type

const jsonTreeViewSlots = (slot: any) => {
  const {
    itemText: _text,
    itemIndicator: _indicator,
    ...tree
  } = treeSlots(slot) as Record<string, AnySlot>
  return {
    ...tree,
    root: withSlot(tree.root, {
      attrs: {
        'aria-orientation': 'vertical',
        'data-orientation': 'vertical',
        'aria-keyshortcuts': (_: JsonTreeViewView, options: JsonTreeViewOptions) =>
          options.copyable ? 'Control+C Meta+C' : undefined,
        'data-filtering': (_: JsonTreeViewView, options: JsonTreeViewOptions) =>
          jsonFlag(options.query),
        'data-empty': (state: JsonTreeViewView, options: JsonTreeViewOptions) =>
          jsonFlag(jsonOf(state, options).isEmpty()),
      },
      bind: (el: Element, part: PartContext) =>
        (part.api as JsonTreeViewApi).attachJson(el as HTMLElement),
      state: (state: JsonTreeViewView, options: JsonTreeViewOptions) => ({
        readOnly: false,
        required: false,
        multiple: false,
        cascade: false,
        orientation: 'vertical',
        empty: jsonOf(state, options).isEmpty(),
        filtering: Boolean(options.query),
      }),
    }),
    item: withSlot(jsonItemSlot(tree.item), {
      attrs: {
        'data-type': (_: JsonTreeViewView, __: JsonTreeViewOptions, props: JsonItemProps) =>
          props.node?.type,
        'aria-describedby': (
          state: JsonTreeViewView,
          options: JsonTreeViewOptions,
          props: JsonItemProps,
        ) => (props.node ? jsonOf(state, options).getDescriptionId(props.node) : undefined),
        style: (_: JsonTreeViewView, __: JsonTreeViewOptions, props: JsonItemProps) =>
          props.node ? `--tree-item-level:${props.node.level}` : undefined,
      },
      state: (_: JsonTreeViewView, __: JsonTreeViewOptions, props: JsonItemProps) => ({
        type: props.node?.type,
      }),
    }),
    key: slot({
      props: rowProps(),
      attrs: {
        'data-type': typeOf,
        'data-index': (state: JsonTreeViewView, options: JsonTreeViewOptions, props: RowProps) => {
          const key = nodeOf(state, options, props)?.key
          return typeof key === 'number' ? String(key) : undefined
        },
      },
      present: (state: JsonTreeViewView, options: JsonTreeViewOptions, props: RowProps) => {
        const node = nodeOf(state, options, props)
        return node ? jsonOf(state, options).getKeyText(node) !== null : false
      },
      instant: true,
      state: (state: JsonTreeViewView, options: JsonTreeViewOptions, props: RowProps) => {
        const node = nodeOf(state, options, props)
        return {
          type: node?.type,
          index: typeof node?.key === 'number' ? node.key : null,
        }
      },
    }),
    value: slot({
      props: rowProps(),
      attrs: { 'data-type': typeOf },
      present: (state: JsonTreeViewView, options: JsonTreeViewOptions, props: RowProps) => {
        const type = typeOf(state, options, props)
        return type !== undefined && type !== 'range'
      },
      instant: true,
      state: (state: JsonTreeViewView, options: JsonTreeViewOptions, props: RowProps) => ({
        type: typeOf(state, options, props),
      }),
    }),
    count: slot({
      props: rowProps(),
      attrs: { 'data-type': typeOf },
      present: (state: JsonTreeViewView, options: JsonTreeViewOptions, props: RowProps) => {
        const node = nodeOf(state, options, props)
        return node ? isJsonTreeViewContainerType(node.type) && (node.count ?? 0) > 0 : false
      },
      instant: true,
      state: (state: JsonTreeViewView, options: JsonTreeViewOptions, props: RowProps) => {
        const node = nodeOf(state, options, props)
        return { type: node?.type, count: node?.count ?? 0 }
      },
    }),
    empty: slot({
      present: (state: JsonTreeViewView, options: JsonTreeViewOptions) =>
        jsonOf(state, options).isEmpty(),
      instant: true,
    }),
    status: withSlot(tree.status, {
      bind: (el: Element, part: PartContext) => {
        const { box } = part.state as JsonTreeViewView
        box.status = el as HTMLElement
        return () => {
          if (box.status === el) box.status = null
        }
      },
    }),
    descriptions: slot({ attrs: { hidden: '' } }),
  }
}

/**
 * JSON Tree View as a primitive (01 · The primitive): Tree's slots on a tree whose options the
 * value gives (`JsonTreeViewController`, in the instance's box): the nodes as `items`, the query
 * as the filter, the open containers up to `defaultExpandedDepth` while `expanded` and
 * `defaultExpanded` are unset. An Item takes its `node` (its id is Tree's value, its key the
 * label); the Key, Value and Count inside it read the node of their `row`. The renderer renders
 * the rows: `getRoots()` under the Root, `getMembers(node)` in a Group, the Key's and Value's
 * texts from `json.getKeyPieces` and `json.getValuePieces` (matches in a `mark`), the Count's
 * from `json.getCountText`, and one span per `getDescriptions()` entry in `descriptions`, after
 * the status region. A Group is Tree's (`jsonTreeViewGroupPrimitive`) with this instance as its
 * `root`.
 */
export const jsonTreeViewPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'json-tree-view',
  options: jsonTreeViewOptions,
  uses: [
    /* @__PURE__ */ fieldControl({
      value: () => null,
      disabled: ((state: TreeView) => Boolean(state.field.disabled)) as never,
    }),
    keysAfterRows,
  ],
  state: jsonTreeViewState as never,
  api: jsonTreeViewApi,
  slots: jsonTreeViewSlots,
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const jsonTreeViewTags = {
  root: 'div',
  item: 'div',
  itemContent: 'div',
  itemToggle: 'span',
  key: 'bdi',
  value: 'bdi',
  count: 'span',
  empty: 'div',
  status: 'div',
  descriptions: 'div',
} as const

/** A JSON Tree View Group: Tree's group, given the JSON Tree View's instance as its `root`. */
export const jsonTreeViewGroupPrimitive = treeGroupPrimitive
export const jsonTreeViewGroupTags = treeGroupTags

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const jsonTreeViewSamples = {
  defaultExpandedDepth: [undefined, 0, 2],
  query: [undefined, 'a', 'zzz'],
  sortKeys: [undefined, true],
}

export const jsonTreeViewTree: PartTree = {
  component: 'JsonTreeView',
  root: {
    part: 'Root',
    props: { 'aria-label': 'Data' },
    options: true,
    bind: {
      value: {
        when: 'empty',
        value: {},
        otherwise: { name: 'Ada', tags: ['math', 'code'], born: 1815, alive: false },
      },
    },
    fn: { args: ['$node'] },
    children: [
      {
        part: 'Item',
        bind: { node: '$node' },
        children: [
          {
            part: 'ItemContent',
            children: [
              { part: 'ItemToggle', children: ['▸'] },
              { part: 'Key', when: 'keyed' },
              { part: 'Value' },
              { part: 'Count' },
            ],
          },
          { part: 'Group' },
        ],
      },
    ],
  },
}
