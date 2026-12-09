import {
  Fragment,
  computed,
  createTextVNode,
  defineComponent,
  h,
  inject,
  onMounted,
  onScopeDispose,
  onUpdated,
  provide,
  useId,
  watch,
} from 'vue'
import type { ComputedRef, InjectionKey, PropType, VNode, VNodeChild } from 'vue'
import type {
  JsonTreeViewCopyDetails,
  JsonTreeViewNode,
  JsonTreeViewQueryTarget,
  JsonTreeViewSortKeys,
  JsonTreeViewType,
  TreeOrientation,
} from '@hamur/ui-core'
import { TreeNameCheck, checkJsonTreeViewParts } from '@hamur/ui-dom'
import type { JsonTreeViewTextPiece } from '@hamur/ui-dom'
import { jsonTreeViewPrimitive, jsonTreeViewTags } from '@hamur/ui-dom/json-tree-view'
import type { JsonTreeViewApi } from '@hamur/ui-dom/json-tree-view'
import { getTreeRowInfo, treePrimitive } from '@hamur/ui-dom/tree'
import type { TreeOptions, TreeView } from '@hamur/ui-dom/tree'
import { useBaseUiId } from '../internals'
import { useDirection } from '../direction'
import { createParts, injectInstance, instanceKey, usePart, usePrimitive } from '../primitive'
import type { PartLife } from '../primitive'
import { useSelect } from '../primitive-form'
import { provideVirtualizerHost } from '../virtualizer/host'
import { Virtualizer } from '../virtualizer'
import {
  TreeEmpty,
  TreeGroup,
  TreeItemContent,
  TreeItemRowKey,
  TreeItemToggle,
  treeItemLife,
} from '../tree/index'
import type {
  TreeGroupState,
  TreeItemState,
  TreeRootExpandedChangeEventDetails,
  TreeRootHighlightEventDetails,
} from '../tree/index'
import { treeHostOf, useTreeRows } from '../tree/shared'

export type {
  TreeItemContentState as JsonTreeViewItemContentState,
  TreeItemToggleState as JsonTreeViewItemToggleState,
} from '../tree/index'
export { TreeItemDataAttributes as JsonTreeViewItemDataAttributes } from '../tree/index'
export type {
  JsonTreeViewCopyDetails,
  JsonTreeViewLabels,
  JsonTreeViewNode,
  JsonTreeViewPathSegment,
  JsonTreeViewQueryTarget,
  JsonTreeViewSortKeys,
  JsonTreeViewType,
} from '@hamur/ui-core'
export {
  formatJsonTreeViewPath,
  getJsonTreeViewContainerIds,
  getJsonTreeViewCopyText,
} from '@hamur/ui-core'
export type JsonTreeViewExpandedChangeEventDetails = TreeRootExpandedChangeEventDetails

export interface JsonTreeViewRootState {
  /** Whether the component should ignore user interaction (never in a JSON tree view). */
  disabled: boolean
  /** Whether the value cannot change (reported `false` as Tree does). */
  readOnly: boolean
  /** Whether a value is required (never). */
  required: boolean
  /** Whether multiple items can be selected (never). */
  multiple: boolean
  /** Whether checking an item checks its descendants (never). */
  cascade: boolean
  /** The orientation of the tree. */
  orientation: TreeOrientation
  /** Whether a query matches nothing. */
  empty: boolean
  /** Whether a keyboard move is pending (never). */
  moving: boolean
  /** Whether `query` is not empty. */
  filtering: boolean
}
export interface JsonTreeViewItemState extends TreeItemState {
  /** The type of the item's value. */
  type: JsonTreeViewType
}
export interface JsonTreeViewKeyState {
  /** The type of the node's value. */
  type: JsonTreeViewType
  /** The index of an array member, `null` otherwise. */
  index: number | null
}
export interface JsonTreeViewValueState {
  /** The type of the node's value. */
  type: JsonTreeViewType
}
export interface JsonTreeViewCountState {
  /** The type of the node's value. */
  type: JsonTreeViewType
  /** The number of members. */
  count: number
}
export interface JsonTreeViewGroupState extends TreeGroupState {}

interface JsonTreeViewRootContextValue {
  /** The Root's default slot: the row of a node. */
  readonly template: (node: JsonTreeViewNode) => VNodeChild
  /** Whether a Virtualizer renders the rows: a Group renders none. */
  readonly virtualized: ComputedRef<boolean>
}

const JsonTreeViewRootKey: InjectionKey<JsonTreeViewRootContextValue> = Symbol('JsonTreeViewRoot')

const renderProp = () =>
  ({ type: [Object, Function], default: undefined }) as unknown as {
    type: PropType<unknown>
    default: undefined
  }

const anyProp = <T = any>() =>
  ({ type: null, default: undefined }) as unknown as { type: PropType<T>; default: undefined }

const fnProp = <T>() =>
  ({ type: Function, default: undefined }) as unknown as { type: PropType<T>; default: undefined }

const EMPTY: readonly never[] = []

/** The text and the matches of a key or a value as nodes: a match is in a `<mark>`. */
function piecesToNodes(pieces: readonly JsonTreeViewTextPiece[]): VNode[] {
  if (pieces.length === 1 && !pieces[0].match) {
    return [createTextVNode(pieces[0].text)]
  }
  return pieces.map((piece, index) =>
    piece.match ? h('mark', { key: index }, piece.text) : createTextVNode(piece.text),
  )
}

/**
 * A read-only tree of one value that came from JSON: objects and arrays open and close,
 * primitives show their type, and the focused value is copied with Ctrl/Cmd+C.
 * Renders a `<div>` element, followed by the status region and the type descriptions.
 *
 * Not in upstream (decision 73, `docs/design/log/json-tree-view.md`).
 */
export const JsonTreeViewRoot = /* @__PURE__ */ defineComponent({
  name: 'JsonTreeViewRoot',
  inheritAttrs: false,
  props: {
    /** The value shown. It is never changed by the component. */
    value: anyProp(),
    /** The ids (JSON Pointers) of the open containers. Use when controlled. */
    expanded: { type: Array as PropType<readonly string[]>, default: undefined },
    /**
     * The ids of the containers open when the tree is initially rendered. Without it and
     * `expanded`, `defaultExpandedDepth` decides.
     */
    defaultExpanded: { type: Array as PropType<readonly string[]>, default: undefined },
    /**
     * Without `expanded` and `defaultExpanded`, the containers up to this level start open
     * (ranges never do). @default 1
     */
    defaultExpandedDepth: { type: Number, default: 1 },
    /**
     * Whether object keys are sorted (`true`: numeric-aware in the locale), or how. Arrays are
     * never sorted. @default false
     */
    sortKeys: {
      type: null as unknown as PropType<JsonTreeViewSortKeys>,
      default: false,
    },
    /**
     * An array of more members shows ranges of them. `Infinity` turns ranges off. @default 100
     */
    rangeThreshold: { type: Number, default: 100 },
    /** The search: matching items show with their ancestors, which open for the search only. */
    query: { type: String, default: '' },
    /** What the query matches: keys, primitive values, or both. @default 'all' */
    queryTarget: {
      type: String as PropType<JsonTreeViewQueryTarget>,
      default: 'all',
    },
    /** Whether Ctrl/Cmd+C on a focused item copies it. @default true */
    copyable: { type: Boolean, default: true },
    /** The text an item copies, in place of `getJsonTreeViewCopyText(node)`. */
    getCopyText: fnProp<(node: JsonTreeViewNode) => string>(),
    /**
     * Whether only the rows near the scroll position render: a flat tree in a Virtualizer that
     * fills the Root, whose height the app sets. @default false
     */
    virtualized: { type: Boolean, default: false },
    /** Whether Down on the last item moves to the first, and Up on the first to the last. @default false */
    loopFocus: { type: Boolean, default: false },
    /** The texts: type descriptions, counts, copy and match announcements, and Tree's. */
    labels: { type: Object as PropType<Record<string, any>>, default: undefined },
    id: String,
    className: { type: null as unknown as PropType<unknown>, default: undefined },
    style: { type: null as unknown as PropType<unknown>, default: undefined },
    render: renderProp(),
  },
  emits: {
    'update:expanded': (_expanded: string[]) => true,
    /** Called when containers open or close. */
    expandedChange: (_expanded: string[], _details: JsonTreeViewExpandedChangeEventDetails) => true,
    /** Called after a copy settles, with the node, the text and the failure (`null` on success). */
    itemCopy: (_details: JsonTreeViewCopyDetails) => true,
    /** Called when the focused item changes. `null` when focus leaves the tree. */
    highlightChange: (_node: JsonTreeViewNode | null) => true,
    /** Called with the number of matches 300 ms after the query last changed. */
    matchCountChange: (_count: number) => true,
    /**
     * Virtualized only: navigation is about to move focus to the row of the node `id` at
     * `details.index`, which may not be mounted. Scroll it into view; focus follows.
     */
    itemHighlighted: (_id: string, _details: TreeRootHighlightEventDetails) => true,
  },
  setup(props, { attrs, emit, slots, expose }) {
    const id = useBaseUiId(() => props.id)
    const direction = useDirection()
    const instance = usePrimitive(
      jsonTreeViewPrimitive,
      () =>
        ({
          value: props.value,
          expanded: props.expanded,
          defaultExpanded: props.defaultExpanded,
          onExpandedChange(expanded: string[], details: { isCanceled: boolean }) {
            emit('expandedChange', expanded, details as JsonTreeViewExpandedChangeEventDetails)
            if (!details.isCanceled) emit('update:expanded', expanded)
          },
          defaultExpandedDepth: props.defaultExpandedDepth,
          sortKeys: props.sortKeys,
          rangeThreshold: props.rangeThreshold,
          query: props.query,
          queryTarget: props.queryTarget,
          onMatchCountChange: (count: number) => emit('matchCountChange', count),
          copyable: props.copyable,
          getCopyText: props.getCopyText,
          onItemCopy: (details: JsonTreeViewCopyDetails) => emit('itemCopy', details),
          onHighlightChange: (node: JsonTreeViewNode | null) => emit('highlightChange', node),
          onItemHighlighted: (id: string, details: TreeRootHighlightEventDetails) =>
            emit('itemHighlighted', id, details),
          virtualized: props.virtualized,
          loopFocus: props.loopFocus,
          labels: props.labels,
          direction: direction.value,
          baseId: id.value,
        }) as never,
    )
    provide(instanceKey(jsonTreeViewPrimitive), instance)
    provide(instanceKey(treePrimitive), instance)
    const api = instance.api as unknown as JsonTreeViewApi
    const revision = useSelect(instance, (view) => view.state.revision)
    const expanded = useSelect(instance, (view) => view.state.expanded)
    const hostActive = useSelect(instance, (view) => view.state.hostActive)
    const virtualized = computed(() => props.virtualized || hostActive.value)

    onMounted(() => checkJsonTreeViewParts({ part: 'Root', value: slots.default }))

    const nameCheck = new TreeNameCheck()
    const check = () => nameCheck.check(attrs['aria-labelledby'] ?? attrs['aria-label'])
    onMounted(check)
    onUpdated(check)
    onScopeDispose(() => nameCheck.dispose())

    const template = (node: JsonTreeViewNode): VNodeChild =>
      (slots.default?.(node) ?? null) as VNodeChild
    provide(JsonTreeViewRootKey, { template, virtualized })

    const rows = useTreeRows(instance, () => api.json.getTreeParams().items)
    provideVirtualizerHost(treeHostOf(instance, 'JsonTreeView'), () => ({
      collection: rows.value as unknown[],
      groups: null,
      activeItem: null,
      columns: null,
    }))

    let element: Element | undefined
    const rootPart = usePart(instance, 'root', 'div', (next) => void (element = next), true)
    const statusPart = usePart(instance, 'status', 'div')
    const descriptionsPart = usePart(instance, 'descriptions', 'div')
    expose({
      get $el() {
        return element ?? null
      },
    })

    const content = (): VNode[] =>
      [
        virtualized.value
          ? h(
              Virtualizer,
              { scrollElement: null },
              {
                default: ({ item }: { item: { value: unknown } }) => {
                  const node = api.getNode(item.value)
                  return node ? template(node) : null
                },
              },
            )
          : api
              .getRoots()
              .map((node) => h(Fragment, { key: node.id }, [template(node)] as VNode[])),
        h(TreeEmpty, null, () => [createTextVNode(api.getLabels().noMatches)]),
      ].flat() as VNode[]

    return () => {
      void [
        revision.value,
        expanded.value,
        props.value,
        props.query,
        props.queryTarget,
        props.sortKeys,
        props.rangeThreshold,
        props.labels,
      ]
      return [
        rootPart(
          { className: props.className, style: props.style, render: props.render } as never,
          { ...attrs, id: props.id },
          content,
        ),
        statusPart({}, {}),
        descriptionsPart({}, {}, () =>
          api
            .getDescriptions()
            .map((description) =>
              h('span', { key: description.type, id: description.id }, description.text),
            ),
        ),
      ]
    }
  },
})

const outsideItem = () =>
  new Error(
    'Base UI: JsonTreeViewItemContext is missing. JsonTreeView item parts must be placed within ' +
      '<JsonTreeView.Item>.',
  )

/** The row of the Item a Key, a Value or a Count is placed in. */
function useRow() {
  const row = inject(TreeItemRowKey, undefined)
  if (!row) throw outsideItem()
  return row
}

const itemLife = treeItemLife((props) => (props.node as JsonTreeViewNode | undefined)?.id)

const selectQuery = (view: { options: { query?: string; queryTarget?: string } }) =>
  `${view.options.query}\u0000${view.options.queryTarget}`

/** A Key or a Value: the text of the Item's node, its matches in a `<mark>`; the author's children win. */
const textLife =
  (kind: 'key' | 'value'): PartLife =>
  (instance, props) => {
    const row = useRow()
    const key = useId()
    const query = useSelect(instance, selectQuery as never)
    const api = instance.api as unknown as JsonTreeViewApi
    return {
      props: new Proxy(props, {
        get: (target, name) =>
          name === 'partKey' ? key : name === 'row' ? row.value : target[name as string],
      }),
      children: (slot) =>
        slot ??
        (() => {
          void query.value
          const node = api.getNode(row.value.value)
          return node
            ? piecesToNodes(
                kind === 'key' ? api.json.getKeyPieces(node) : api.json.getValuePieces(node),
              )
            : []
        }),
    }
  }

/** A Count: the text of the Item's node's member count; the author's children win. */
const countLife: PartLife = (instance, props) => {
  const row = useRow()
  const key = useId()
  const api = instance.api as unknown as JsonTreeViewApi
  return {
    props: new Proxy(props, {
      get: (target, name) =>
        name === 'partKey' ? key : name === 'row' ? row.value : target[name as string],
    }),
    children: (slot) =>
      slot ??
      (() => {
        const node = api.getNode(row.value.value)
        return node ? [createTextVNode(api.json.getCountText(node))] : []
      }),
  }
}

const parts = createParts(
  jsonTreeViewPrimitive,
  {
    item: jsonTreeViewTags.item,
    key: jsonTreeViewTags.key,
    value: jsonTreeViewTags.value,
    count: jsonTreeViewTags.count,
  },
  undefined,
  { item: itemLife, key: textLife('key'), value: textLife('value'), count: countLife },
)

const ItemPart = parts.Item

/**
 * The item of a node, with its row (`JsonTreeView.ItemContent`) and its members
 * (`JsonTreeView.Group`): Tree's item, named by its row and described by its type.
 * Renders a `<div>` element.
 *
 * Not in upstream (decision 73, `docs/design/log/json-tree-view.md`).
 */
export const JsonTreeViewItem = /* @__PURE__ */ defineComponent({
  name: 'JsonTreeViewItem',
  inheritAttrs: false,
  props: {
    /** The node the Root's default slot received. */
    node: { type: Object as PropType<JsonTreeViewNode>, default: undefined },
    className: { type: null as unknown as PropType<unknown>, default: undefined },
    style: { type: null as unknown as PropType<unknown>, default: undefined },
    render: renderProp(),
  },
  setup(props, { attrs, slots }) {
    useRootContext()
    watch(
      () => props.node,
      (node) => checkJsonTreeViewParts({ part: 'Item', value: node }),
      { immediate: true, flush: 'post' },
    )
    return () => (props.node ? h(ItemPart as never, { ...props, ...attrs }, slots) : null)
  },
})

function useRootContext() {
  const context = inject(JsonTreeViewRootKey, undefined)
  if (!context) {
    throw new Error(
      'Base UI: JsonTreeViewRootContext is missing. JsonTreeView parts must be placed within ' +
        '<JsonTreeView.Root>.',
    )
  }
  return context
}

/**
 * The key of the item's node: an object key as it is, an array index, or a range's label;
 * matches of the query in a `<mark>`. Renders nothing for a keyless node.
 * Renders a `<bdi>` element.
 *
 * Not in upstream (decision 73, `docs/design/log/json-tree-view.md`).
 */
export const JsonTreeViewKey = parts.Key

/**
 * The value of the item's node as text: a string with its quotes, numbers, `true`, `null`,
 * `{…}` for a container; matches of the query in a `<mark>`. Renders nothing for a range.
 * Renders a `<bdi>` element.
 *
 * Not in upstream (decision 73, `docs/design/log/json-tree-view.md`).
 */
export const JsonTreeViewValue = parts.Value

/**
 * The number of members of the item's node: `3 keys` for an object, `2 items` for an array or a
 * range. Renders nothing for a leaf, `{}` and `[]` included.
 * Renders a `<span>` element.
 *
 * Not in upstream (decision 73, `docs/design/log/json-tree-view.md`).
 */
export const JsonTreeViewCount = parts.Count

/**
 * The members of an item's node, each rendered by the Root's default slot, shown while it is
 * open. Renders nothing in a `virtualized` tree, whose rows are flat.
 * Renders a `<div>` element.
 *
 * Not in upstream (decision 73, `docs/design/log/json-tree-view.md`).
 */
export const JsonTreeViewGroup = /* @__PURE__ */ defineComponent({
  name: 'JsonTreeViewGroup',
  inheritAttrs: false,
  props: {
    /**
     * Whether to keep the element in the DOM while the item is closed. This prop is ignored when
     * `hiddenUntilFound` is used. @default false
     */
    keepMounted: { type: Boolean, default: false },
    /**
     * Allows the browser's built-in page search to find and open the group's items. Overrides
     * `keepMounted` and uses `hidden="until-found"`. @default false
     */
    hiddenUntilFound: { type: Boolean, default: false },
    className: { type: null as unknown as PropType<unknown>, default: undefined },
    style: { type: null as unknown as PropType<unknown>, default: undefined },
    render: renderProp(),
  },
  setup(props, { attrs }) {
    const root = useRootContext()
    const row = useRow()
    const instance = injectInstance(treePrimitive)!
    const api = instance.api as unknown as JsonTreeViewApi
    const revision = useSelect(instance, (view) => view.state.revision)
    const open = useSelect(
      instance,
      (view) =>
        getTreeRowInfo(view.state as TreeView, view.options as TreeOptions, row.value).expanded,
    )
    return () => {
      void revision.value
      if (root.virtualized.value) return null
      const node = api.getNode(row.value.value)
      const shown = open.value || props.keepMounted || props.hiddenUntilFound
      const members = shown && node ? api.getMembers(node) : EMPTY
      return h(TreeGroup, { ...props, ...attrs } as never, () =>
        members.map((member) =>
          h(Fragment, { key: member.id }, [root.template(member)] as VNode[]),
        ),
      )
    }
  },
})

export const JsonTreeView: {
  Root: typeof JsonTreeViewRoot
  Item: typeof JsonTreeViewItem
  ItemContent: typeof TreeItemContent
  ItemToggle: typeof TreeItemToggle
  Key: typeof JsonTreeViewKey
  Value: typeof JsonTreeViewValue
  Count: typeof JsonTreeViewCount
  Group: typeof JsonTreeViewGroup
} = {
  Root: JsonTreeViewRoot,
  Item: JsonTreeViewItem,
  ItemContent: TreeItemContent,
  ItemToggle: TreeItemToggle,
  Key: JsonTreeViewKey,
  Value: JsonTreeViewValue,
  Count: JsonTreeViewCount,
  Group: JsonTreeViewGroup,
}
