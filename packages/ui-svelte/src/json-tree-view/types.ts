import type { Snippet } from 'svelte'
import type {
  JsonTreeViewCopyDetails,
  JsonTreeViewLabelsInput,
  JsonTreeViewNode,
  JsonTreeViewQueryTarget,
  JsonTreeViewSortKeys,
  JsonTreeViewType,
  TreeLabels,
  TreeOrientation,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'
import type {
  TreeItemContentProps,
  TreeItemContentState,
  TreeItemToggleProps,
  TreeItemToggleState,
  TreeGroupProps,
  TreeGroupState,
  TreeItemState,
  TreeRootExpandedChangeEventDetails,
  TreeRootHighlightEventDetails,
} from '../tree/types'

export interface JsonTreeViewRootState {
  /** Whether the component should ignore user interaction (never in a JSON tree view). */
  disabled: boolean
  /** Whether the value cannot change (always true in effect; reported `false` as Tree does). */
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

export type JsonTreeViewRootLabels = JsonTreeViewLabelsInput & Partial<TreeLabels>

export type JsonTreeViewExpandedChangeEventDetails = TreeRootExpandedChangeEventDetails

export interface JsonTreeViewRootProps extends Omit<PartProps<JsonTreeViewRootState>, 'children'> {
  /** The value shown. It is never changed by the component. */
  value: unknown
  /**
   * The row of a node: rendered for each top-level node, by each Group for its members, and by
   * the Virtualizer for each visible row when `virtualized`.
   */
  children: Snippet<[node: JsonTreeViewNode]>
  /** The ids (JSON Pointers) of the open containers. Use when controlled. */
  expanded?: readonly string[] | undefined
  /**
   * The ids of the containers open when the tree is initially rendered. Without it and
   * `expanded`, `defaultExpandedDepth` decides.
   */
  defaultExpanded?: readonly string[] | undefined
  /** Event handler called when containers open or close. */
  onExpandedChange?:
    | ((expanded: string[], eventDetails: JsonTreeViewExpandedChangeEventDetails) => void)
    | undefined
  /**
   * Without `expanded` and `defaultExpanded`, the containers up to this level start open
   * (ranges never do).
   * @default 1
   */
  defaultExpandedDepth?: number | undefined
  /**
   * Whether object keys are sorted (`true`: numeric-aware in the locale), or how. Arrays are
   * never sorted.
   * @default false
   */
  sortKeys?: JsonTreeViewSortKeys | undefined
  /**
   * An array of more members shows ranges of them. `Infinity` turns ranges off.
   * @default 100
   */
  rangeThreshold?: number | undefined
  /** The search: matching items show with their ancestors, which open for the search only. */
  query?: string | undefined
  /**
   * What the query matches: keys, primitive values, or both.
   * @default 'all'
   */
  queryTarget?: JsonTreeViewQueryTarget | undefined
  /** Called with the number of matches 300 ms after the query last changed. */
  onMatchCountChange?: ((count: number) => void) | undefined
  /**
   * Whether Ctrl/Cmd+C on a focused item copies it.
   * @default true
   */
  copyable?: boolean | undefined
  /** The text an item copies, in place of `getJsonTreeViewCopyText(node)`. */
  getCopyText?: ((node: JsonTreeViewNode) => string) | undefined
  /** Called after a copy settles, with the node, the text and the failure (`null` on success). */
  onItemCopy?: ((details: JsonTreeViewCopyDetails) => void) | undefined
  /** Event handler called when the focused item changes. `null` when focus leaves the tree. */
  onHighlightChange?: ((node: JsonTreeViewNode | null) => void) | undefined
  /**
   * Whether only the rows near the scroll position render: a flat tree in a Virtualizer that
   * fills the Root, whose height the app sets.
   * @default false
   */
  virtualized?: boolean | undefined
  /**
   * Virtualized only: called when navigation is about to move focus to the row of the node
   * `id` at `details.index`, which may not be mounted. Scroll it into view; focus follows.
   */
  onItemHighlighted?:
    | ((id: string, eventDetails: TreeRootHighlightEventDetails) => void)
    | undefined
  /**
   * Whether Down on the last item moves to the first, and Up on the first to the last.
   * @default false
   */
  loopFocus?: boolean | undefined
  /** The texts: type descriptions, counts, copy and match announcements, and Tree's. */
  labels?: JsonTreeViewRootLabels | undefined
}

export interface JsonTreeViewItemState extends TreeItemState {
  /** The type of the item's value. */
  type: JsonTreeViewType
}

export interface JsonTreeViewItemProps extends PartProps<JsonTreeViewItemState> {
  /** The node the Root's children snippet received. */
  node: JsonTreeViewNode
}

export interface JsonTreeViewKeyState {
  /** The type of the node's value. */
  type: JsonTreeViewType
  /** The index of an array member, `null` otherwise. */
  index: number | null
}

export type JsonTreeViewItemContentProps = TreeItemContentProps
export type JsonTreeViewItemContentState = TreeItemContentState
export type JsonTreeViewItemToggleProps = TreeItemToggleProps
export type JsonTreeViewItemToggleState = TreeItemToggleState
export interface JsonTreeViewEmptyProps extends PartProps<{}> {}

export interface JsonTreeViewKeyProps extends PartProps<JsonTreeViewKeyState> {}

export interface JsonTreeViewValueState {
  /** The type of the node's value. */
  type: JsonTreeViewType
}

export interface JsonTreeViewValueProps extends PartProps<JsonTreeViewValueState> {}

export interface JsonTreeViewCountState {
  /** The type of the node's value. */
  type: JsonTreeViewType
  /** The number of members. */
  count: number
}

export interface JsonTreeViewCountProps extends PartProps<JsonTreeViewCountState> {}

export interface JsonTreeViewGroupState extends TreeGroupState {}

export interface JsonTreeViewGroupProps extends TreeGroupProps {}
