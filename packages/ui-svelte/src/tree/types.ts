import type {
  ChangeEventDetails,
  CollapsibleTransitionStatus,
  FieldRootState,
  TreeCascadeValue,
  TreeDropPosition,
  TreeLabels,
  TreeMoveDetails,
  TreeOrientation,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export interface TreeRootState extends FieldRootState {
  /** Whether the user should be unable to change the selection. */
  readOnly: boolean
  /** Whether the user must choose a value before submitting a form. */
  required: boolean
  /** Whether multiple items can be selected. */
  multiple: boolean
  /** Whether checking an item checks its descendants. */
  cascade: boolean
  /** The orientation of the tree. */
  orientation: TreeOrientation
  /** Whether the tree has no items. */
  empty: boolean
  /** Whether a keyboard move is pending. */
  moving: boolean
}

export interface TreeRootActions {
  /** Starts a move of the selected items, or of the focused one. */
  startMove(): void
  /** Drops the moving items at the target; `null` with `inside` is the top level. */
  completeMove(target: unknown, position: TreeDropPosition): boolean
  /** Cancels a pending move. */
  cancelMove(): void
}

export type TreeRootChangeEventReason = 'pointer' | 'keyboard' | 'none'
export type TreeRootChangeEventDetails = ChangeEventDetails<TreeRootChangeEventReason> & {
  /** The pressed or focused item's value. */
  item: unknown
  /** With `cascade`, what the change checked and unchecked. */
  changed?: { checked: unknown[]; unchecked: unknown[] } | undefined
}
export type TreeRootExpandedChangeEventReason = 'pointer' | 'keyboard' | 'none'
export type TreeRootExpandedChangeEventDetails =
  ChangeEventDetails<TreeRootExpandedChangeEventReason> & {
    /** The item one toggle opened or closed. */
    item?: unknown
    /** Whether that item opens. */
    open?: boolean | undefined
    /** The items `*` or find-in-page opened together. */
    items?: unknown[] | undefined
  }
export type TreeRootItemMoveEventReason = 'drop' | 'keyboard' | 'none'
export type TreeRootItemMoveEventDetails = ChangeEventDetails<TreeRootItemMoveEventReason>
export interface TreeRootHighlightEventDetails {
  /** `keyboard` for a key press, `none` for `highlightedValue`. */
  reason: 'keyboard' | 'none'
  /** The position of the row among the visible rows. */
  index: number
  event: Event | undefined
}

export interface TreeRootProps<Value = any> extends PartProps<TreeRootState> {
  /**
   * The value of the tree. Use when controlled.
   * An array when `multiple` is `true`; with `cascade`, in the `cascadeValue` form.
   */
  value?: Value | readonly Value[] | null | undefined
  /** The uncontrolled value of the tree when it's initially rendered. */
  defaultValue?: Value | readonly Value[] | null | undefined
  /** Event handler called when the value changes. */
  onValueChange?: ((value: any, eventDetails: TreeRootChangeEventDetails) => void) | undefined
  /**
   * Whether multiple items can be selected.
   * @default false
   */
  multiple?: boolean | undefined
  /**
   * With `multiple`: checking an item checks its enabled descendants, a parent shows checked,
   * unchecked or mixed, and items carry `aria-checked` instead of `aria-selected`.
   * @default false
   */
  cascade?: boolean | undefined
  /**
   * What the value holds under `cascade`: every checked item (`'all'`), only the topmost
   * checked items (`'parents'`), or only checked leaves (`'leaves'`).
   * @default 'all'
   */
  cascadeValue?: TreeCascadeValue | undefined
  /**
   * Whether items can be selected. With `false`, Enter and Space only act (toggle a parent,
   * follow a link). An item's own `selectable` overrides it.
   * @default true
   */
  selectable?: boolean | undefined
  /**
   * Whether the last selected item of a `multiple` tree cannot be deselected.
   * @default false
   */
  disallowEmptySelection?: boolean | undefined
  /** The values of the open items. Use when controlled. */
  expanded?: readonly Value[] | undefined
  /** The values of the items open when the tree is initially rendered. */
  defaultExpanded?: readonly Value[] | undefined
  /** Event handler called when items open or close. */
  onExpandedChange?:
    | ((expanded: Value[], eventDetails: TreeRootExpandedChangeEventDetails) => void)
    | undefined
  /**
   * Whether a press on a parent's row toggles it as well as selecting it. A press with
   * Ctrl/Cmd or Shift in a `multiple` tree never toggles.
   * @default true
   */
  expandOnPress?: boolean | undefined
  /**
   * Called when an item whose children are not loaded is expanded (an `expandable` item
   * without a Group, or one `getItemChildren` returns `null` for). The item opens when the
   * promise resolves; return the children so the tree can announce their count. Aborted on
   * collapse or unmount.
   */
  loadChildren?:
    | ((item: Value, options: { signal: AbortSignal }) => Promise<readonly Value[] | void>)
    | undefined
  /** Called when `loadChildren` rejects. The item stays collapsed and the next expand retries. */
  onLoadChildrenError?: ((item: Value, error: unknown) => void) | undefined
  /**
   * The whole tree as data, mounted or not. Required with `virtualized`; otherwise it lets the
   * tree know items inside collapsed, unmounted branches.
   */
  items?: readonly Value[] | undefined
  /**
   * The children of an item of `items`: an array (a parent, possibly empty), `null` (a parent
   * not loaded yet) or `undefined` (a leaf).
   */
  getItemChildren?: ((item: Value) => readonly Value[] | null | undefined) | undefined
  /**
   * Whether the app renders only some rows (a virtualizer): the visible rows of `items` as a
   * flat list of `Tree.Item`s with their `index`, directly inside the root.
   * @default false
   */
  virtualized?: boolean | undefined
  /**
   * Virtualized only: called when navigation is about to move focus to the row at
   * `details.index`, which may not be mounted. Scroll it into view; focus follows.
   */
  onItemHighlighted?:
    | ((item: Value, eventDetails: TreeRootHighlightEventDetails) => void)
    | undefined
  /** Converts an item to its text, for typeahead and items that are not mounted. */
  itemToStringLabel?: ((item: Value) => string) | undefined
  /** Converts an item value to a string for form submission. */
  itemToStringValue?: ((item: Value) => string) | undefined
  /**
   * Custom comparison logic used to determine if an item value matches the current value.
   * Defaults to `Object.is` comparison.
   */
  isItemEqualToValue?: ((itemValue: Value, value: Value) => boolean) | undefined
  /** Whether an item of `items` is disabled, for items that are not mounted. */
  isItemDisabled?: ((item: Value) => boolean) | undefined
  /**
   * The value of the focused item. When it changes while focus is inside the tree, focus moves
   * to that item. It never moves focus into the tree.
   */
  highlightedValue?: Value | null | undefined
  /** Event handler called when the focused item changes. `null` when focus leaves the tree. */
  onHighlightChange?: ((value: Value | null) => void) | undefined
  /**
   * The orientation of the tree. `horizontal` swaps Down/Right and Up/Left.
   * @default 'vertical'
   */
  orientation?: TreeOrientation | undefined
  /**
   * Whether Down on the last item moves to the first, and Up on the first to the last.
   * @default false
   */
  loopFocus?: boolean | undefined
  /**
   * Whether items can be moved by dragging their row, or with Ctrl/Cmd+X and Ctrl/Cmd+V.
   * The app applies the move in `onItemMove`.
   * @default false
   */
  allowMove?: boolean | undefined
  /**
   * Whether a move may happen. A move into a moved item's own subtree, onto a disabled item or
   * of a disabled item is refused before this is asked.
   */
  canMove?: ((details: TreeMoveDetails<Value>) => boolean) | undefined
  /** Called with a move, in terms of the tree after it. Apply it to the data. */
  onItemMove?:
    | ((details: TreeMoveDetails<Value>, eventDetails: TreeRootItemMoveEventDetails) => void)
    | undefined
  /** A ref to start, complete and cancel a move from the app (a context menu). */
  actionsRef?: { current: TreeRootActions | null } | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the selection.
   * Focus, expansion and typeahead still work.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must choose a value before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /** Identifies the field when a form is submitted. */
  name?: string | undefined
  /** Identifies the form that owns the hidden inputs. */
  form?: string | undefined
  /** A ref to access the hidden input element. */
  inputRef?:
    | { current: HTMLInputElement | null }
    | ((element: HTMLInputElement | null) => void)
    | undefined
  /**
   * The texts of the status region. `{name}`, `{count}` and `{target}` are replaced.
   * `expanded`, `collapsed`, `selected` and `deselected` are empty, so not announced.
   */
  labels?: Partial<TreeLabels> | undefined
  id?: string | undefined
}

export interface TreeItemState {
  /** Whether the item is open. */
  expanded: boolean
  /** Whether the item is selected (without `cascade`). */
  selected: boolean
  /** Whether the item is checked (with `cascade`). */
  checked: boolean
  /** Whether some of the item's descendants are checked, not all (with `cascade`). */
  indeterminate: boolean
  /** Whether the item should ignore user interaction. */
  disabled: boolean
  /** Whether the item is highlighted (it holds focus). */
  highlighted: boolean
  /** Whether the item is the current one. */
  active: boolean
  /** Whether the item's children are loading. */
  loading: boolean
  /** Whether the last load of the item's children failed. */
  loadError: boolean
  /** Whether the item has no children. */
  leaf: boolean
  /** The depth of the item, from 1 at the top level. */
  level: number
  /** Whether the item matches TreeSelect.Input's query. */
  match: boolean
  /** Whether the item is being moved. */
  moving: boolean
  /** Where a dragged item would land relative to this one. */
  dropTarget: TreeDropPosition | null
}

export interface TreeItemProps extends PartProps<TreeItemState> {
  /**
   * A unique value that identifies this item.
   * @default null
   */
  value?: any
  /** Overrides the text that typeahead matches. By default the text of `Tree.ItemText`. */
  label?: string | undefined
  /**
   * Whether the component should ignore user interaction. Its descendants are disabled too.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the item can be selected. Overrides the root's `selectable`.
   * @default true
   */
  selectable?: boolean | undefined
  /**
   * Whether the item is a parent whose `Tree.Group` is not rendered yet, so expanding it calls
   * `loadChildren`.
   * @default false
   */
  expandable?: boolean | undefined
  /**
   * Whether the item is the current one (the page shown), as `aria-current="page"`.
   * @default false
   */
  active?: boolean | undefined
  /** Virtualized only: the position of the row among the visible rows. */
  index?: number | undefined
  id?: string | undefined
}

export interface TreeItemContentState extends TreeItemState {}

export interface TreeItemContentProps extends PartProps<TreeItemContentState> {}

export interface TreeItemToggleState {
  /** Whether the item is open. */
  expanded: boolean
  /** Whether the item has no children. */
  leaf: boolean
  /** Whether the item's children are loading. */
  loading: boolean
}

export interface TreeItemToggleProps extends PartProps<TreeItemToggleState> {
  /**
   * Whether to render the toggle for leaves too, to align the rows.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export interface TreeItemIndicatorState {
  /** Whether the item is selected (without `cascade`). */
  selected: boolean
  /** Whether the item is checked (with `cascade`). */
  checked: boolean
  /** Whether some of the item's descendants are checked, not all (with `cascade`). */
  indeterminate: boolean
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface TreeItemIndicatorProps extends PartProps<TreeItemIndicatorState> {
  /**
   * Whether to keep the element in the DOM when the item is not selected.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export interface TreeItemTextState {}

export interface TreeItemTextProps extends PartProps<TreeItemTextState> {}

export interface TreeGroupState {
  /** Whether the group's item is open. */
  open: boolean
  /** The transition status of the component. */
  transitionStatus: CollapsibleTransitionStatus
}

export interface TreeGroupProps extends PartProps<TreeGroupState> {
  /**
   * Whether to keep the element in the DOM while the item is closed.
   * This prop is ignored when `hiddenUntilFound` is used.
   * @default false
   */
  keepMounted?: boolean | undefined
  /**
   * Allows the browser's built-in page search to find and open the group's items.
   * Overrides `keepMounted` and uses `hidden="until-found"`.
   * @default false
   */
  hiddenUntilFound?: boolean | undefined
}

export interface TreeEmptyState {}

export interface TreeEmptyProps extends PartProps<TreeEmptyState> {}
