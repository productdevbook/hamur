import type { Snippet } from 'svelte'
import type {
  CascaderColumn,
  CascaderLabels,
  ChangeEventDetails,
  FieldRootState,
  TreeCascadeValue,
} from '@hamur/ui-core'
import type { CascaderHighlightDetails } from '@hamur/ui-dom'
import type { PartProps, RenderSnippet } from '../internals/Element.svelte'
import type {
  PopoverPopupProps,
  PopoverPopupState,
  PopoverPositionerProps,
  PopoverPositionerState,
  PopoverRootActions,
  PopoverTriggerState,
} from '../popover/types'

export type CascaderRootChangeEventReason = 'item-press' | 'clear-press' | 'form-reset'
export type CascaderRootChangeEventDetails = ChangeEventDetails<CascaderRootChangeEventReason> & {
  /** The pressed item. */
  item: unknown
  /** With `cascade`, what the change checked and unchecked. */
  changed?: { checked: unknown[]; unchecked: unknown[] } | undefined
}
export type CascaderRootOpenChangeEventReason =
  | 'trigger-press'
  | 'outside-press'
  | 'escape-key'
  | 'focus-out'
  | 'item-press'
  | 'list-navigation'
  | 'imperative-action'
  | 'none'
export type CascaderRootOpenChangeEventDetails =
  ChangeEventDetails<CascaderRootOpenChangeEventReason>
export type CascaderRootInputValueChangeEventReason = 'input-change' | 'input-clear'
export type CascaderRootInputValueChangeEventDetails =
  ChangeEventDetails<CascaderRootInputValueChangeEventReason>
export type CascaderRootHighlightEventDetails = CascaderHighlightDetails

export interface CascaderRootProps<Value = any> {
  children?: Snippet | undefined
  /** The id of the field control, for the hidden input. */
  id?: string | undefined
  /** The items of the first column. */
  items: readonly Value[]
  /**
   * The children of an item: an array (a parent), `null` (a parent not loaded) or `undefined`
   * (a leaf).
   */
  getItemChildren?: ((item: Value) => readonly Value[] | null | undefined) | undefined
  /** The selected item, or items with `multiple`. Use when controlled. */
  value?: Value | readonly Value[] | null | undefined
  /**
   * The selected item, or items with `multiple`, when initially rendered.
   * @default null
   */
  defaultValue?: Value | readonly Value[] | null | undefined
  /** Event handler called when the value changes. */
  onValueChange?: ((value: any, eventDetails: CascaderRootChangeEventDetails) => void) | undefined
  /**
   * Whether several items can be selected. The popup stays open after a choice.
   * @default false
   */
  multiple?: boolean | undefined
  /**
   * With `multiple`: checking an item checks its enabled descendants.
   * @default false
   */
  cascade?: boolean | undefined
  /**
   * What the value holds under `cascade`: `'all'`, `'parents'` or `'leaves'`.
   * @default 'all'
   */
  cascadeValue?: TreeCascadeValue | undefined
  /**
   * Whether the last selected item of a `multiple` cascader cannot be deselected.
   * @default false
   */
  disallowEmptySelection?: boolean | undefined
  /**
   * Whether parents can be chosen as well as leaves.
   * @default false
   */
  allowParentSelection?: boolean | undefined
  /** Whether an item can be chosen. When given, it decides alone. */
  isItemSelectable?: ((item: Value) => boolean) | undefined
  /** Whether an item is disabled; its descendants are too. */
  isItemDisabled?: ((item: Value) => boolean) | undefined
  /**
   * Converts an item to its text: ItemText, typeahead, the path text and values not in the data.
   */
  itemToStringLabel?: ((item: Value) => string) | undefined
  /** Converts an item to a string for form submission. */
  itemToStringValue?: ((item: Value) => string) | undefined
  /** Custom comparison logic used to determine if an item matches the value. */
  isItemEqualToValue?: ((itemValue: Value, value: Value) => boolean) | undefined
  /** Called when the highlight lands on a parent whose children are `null`. */
  loadChildren?:
    | ((item: Value, options: { signal: AbortSignal }) => Promise<readonly Value[] | void>)
    | undefined
  /** Called when `loadChildren` rejects. */
  onLoadChildrenError?: ((item: Value, error: unknown) => void) | undefined
  /** The highlighted item, which decides the open path. Use when controlled. */
  highlightedValue?: Value | undefined
  /** Event handler called when the highlight moves. */
  onHighlightChange?: ((value: Value) => void) | undefined
  /**
   * Virtualized only: called when the highlight moves, with the item's index and level, so the
   * app can scroll a row that is not mounted into its column.
   */
  onItemHighlighted?:
    | ((item: Value, eventDetails: CascaderRootHighlightEventDetails) => void)
    | undefined
  /**
   * Whether resting the pointer on an item moves the highlight there.
   * @default false
   */
  expandOnHover?: boolean | undefined
  /**
   * How long the pointer rests on an item before it is highlighted, in milliseconds.
   * @default 100
   */
  expandDelay?: number | undefined
  /**
   * Whether Down on the last item of a column moves to the first, and Up on the first to the last.
   * @default false
   */
  loopFocus?: boolean | undefined
  /**
   * The text between the items of a path.
   * @default ' / '
   */
  separator?: string | undefined
  /** The text of `Cascader.Input`. Use when controlled. */
  inputValue?: string | undefined
  /**
   * The text of `Cascader.Input` when initially rendered.
   * @default ''
   */
  defaultInputValue?: string | undefined
  /** Event handler called when the text of `Cascader.Input` changes. */
  onInputValueChange?:
    | ((value: string, eventDetails: CascaderRootInputValueChangeEventDetails) => void)
    | undefined
  /**
   * Whether an item matches the query: it receives the item, the query and a function that gives
   * an item's path text. By default, a locale-aware, case and diacritic insensitive "contains".
   * `null` leaves filtering to the app.
   */
  filter?:
    | null
    | ((item: Value, query: string, itemToString: (item: Value) => string) => boolean)
    | undefined
  /** The results to show while there is a query, in place of filtering. */
  filteredItems?: readonly Value[] | undefined
  /**
   * Whether the app renders only the visible items of each column.
   * @default false
   */
  virtualized?: boolean | undefined
  /** Whether the popup is open. Use when controlled. */
  open?: boolean | undefined
  /**
   * Whether the popup is initially open.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /** Event handler called when the popup opens or closes. */
  onOpenChange?:
    | ((open: boolean, eventDetails: CascaderRootOpenChangeEventDetails) => void)
    | undefined
  /** Event handler called after any animations complete when the popup opens or closes. */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /** A ref to imperative actions. */
  actionsRef?: { current: PopoverRootActions | null } | undefined
  /**
   * Whether the rest of the page is inert while the popup is open.
   * @default true
   */
  modal?: boolean | 'trap-focus' | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the value. The popup still opens.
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
  /** The texts of the status region. */
  labels?: Partial<CascaderLabels> | undefined
}

export type CascaderLabelState = FieldRootState

export interface CascaderLabelProps extends PartProps<CascaderLabelState, HTMLDivElement> {
  id?: string | undefined
}

export interface CascaderTriggerState extends PopoverTriggerState {}

export interface CascaderTriggerProps extends PartProps<CascaderTriggerState, HTMLButtonElement> {
  disabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`.
   * @default true
   */
  nativeButton?: boolean | undefined
  /** The id of the trigger. */
  id?: string | undefined
}

export interface CascaderValueState extends FieldRootState {
  /** Whether the cascader is read-only. */
  readOnly: boolean
  /** Whether a value is required. */
  required: boolean
  /** Whether nothing is selected, so the placeholder shows. */
  placeholder: boolean
}

export interface CascaderValueProps extends Omit<
  PartProps<CascaderValueState, HTMLSpanElement>,
  'children'
> {
  render?: RenderSnippet<CascaderValueState> | undefined
  ref?: HTMLElement | null
  id?: string | undefined
  /**
   * What to show for the value instead of the path texts: a snippet that receives the value and
   * its paths (one array per selected value, root first), `{#snippet children(value, paths)}`.
   */
  children?: Snippet<[value: any, paths: any[][]]> | undefined
  /** What to show while nothing is selected: text or a snippet. */
  placeholder?: string | Snippet | undefined
}

export interface CascaderIconState {
  /** Whether the popup is open. */
  open: boolean
  /** Whether the cascader is disabled. */
  disabled: boolean
}

export interface CascaderIconProps extends PartProps<CascaderIconState, HTMLSpanElement> {}

export interface CascaderClearState {
  /** Whether the cascader is disabled or read-only. */
  disabled: boolean
}

export interface CascaderClearProps extends PartProps<CascaderClearState, HTMLButtonElement> {
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface CascaderPositionerState extends PopoverPositionerState {}

export interface CascaderPositionerProps extends PopoverPositionerProps {
  /**
   * How to align the popup relative to the specified side.
   * @default 'start'
   */
  align?: PopoverPositionerProps['align']
}

export interface CascaderPopupState extends PopoverPopupState {}

export interface CascaderPopupProps extends PopoverPopupProps {}

export interface CascaderInputState {
  /** Whether the cascader is disabled. */
  disabled: boolean
  /** Whether the popup is open. */
  open: boolean
}

export interface CascaderInputProps extends PartProps<CascaderInputState, HTMLInputElement> {}

export interface CascaderColumnsState {
  /** Whether the cascader is disabled. */
  disabled: boolean
  /** Whether several items can be selected. */
  multiple: boolean
  /** Whether the search results are shown in place of the columns. */
  filtering: boolean
  /** Whether there is nothing to show. */
  empty: boolean
}

export interface CascaderColumnsProps extends Omit<
  PartProps<CascaderColumnsState, HTMLDivElement>,
  'children'
> {
  render?: RenderSnippet<CascaderColumnsState> | undefined
  ref?: HTMLElement | null
  id?: string | undefined
  /**
   * The columns: a snippet that receives the columns of the open path, or the search results,
   * `{#snippet children(columns)}`, rendered once.
   */
  children?: Snippet<[columns: CascaderColumn[]]> | undefined
}

export interface CascaderColumnState {
  /** The level of the column's items; the results are level 1. */
  level: number
  /** Whether the column holds the search results. */
  results: boolean
  /** Whether the parent's children are loading. */
  loading: boolean
  /** Whether the column has no items. */
  empty: boolean
}

export interface CascaderColumnProps extends Omit<
  PartProps<CascaderColumnState, HTMLDivElement>,
  'children'
> {
  render?: RenderSnippet<CascaderColumnState> | undefined
  ref?: HTMLDivElement | null
  /** The column to render, as `Cascader.Columns` hands it over. */
  column: CascaderColumn
  /**
   * The items: a snippet that receives the column's items, `{#snippet children(items)}`,
   * rendered once.
   */
  children?: Snippet<[items: readonly any[]]> | undefined
}

export interface CascaderItemState {
  /** Whether the item is on the open path with its column shown. */
  expanded: boolean
  /** Whether the item is selected (without `cascade`). */
  selected: boolean
  /** Whether the item is checked (with `cascade`). */
  checked: boolean
  /** Whether some of the item's descendants are checked, not all (with `cascade`). */
  indeterminate: boolean
  /** Whether the item is disabled. */
  disabled: boolean
  /** Whether the item is highlighted. */
  highlighted: boolean
  /** Whether the item's children are loading. */
  loading: boolean
  /** Whether loading the item's children failed. */
  loadError: boolean
  /** Whether the item has no children. */
  leaf: boolean
  /** The item's level. */
  level: number
  /** Whether the item can be chosen. */
  selectable: boolean
}

export interface CascaderItemProps extends PartProps<CascaderItemState, HTMLDivElement> {
  /** The item, one of its column's `items`. */
  value: any
  /** The item's index in its column, when the column renders only some of its items. */
  index?: number | undefined
  id?: string | undefined
}

export interface CascaderItemTextState {}

export interface CascaderItemTextProps extends PartProps<CascaderItemTextState, HTMLSpanElement> {}

export interface CascaderItemIndicatorState {
  /** Whether the item is selected (without `cascade`). */
  selected: boolean
  /** Whether the item is checked (with `cascade`). */
  checked: boolean
  /** Whether some of the item's descendants are checked, not all (with `cascade`). */
  indeterminate: boolean
}

export interface CascaderItemIndicatorProps extends PartProps<
  CascaderItemIndicatorState,
  HTMLSpanElement
> {
  /**
   * Whether to keep the indicator in the DOM while the item is neither selected nor checked.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export interface CascaderItemIconState {
  /** Whether the item's column is shown. */
  expanded: boolean
  /** Whether the item's children are loading. */
  loading: boolean
  /** Whether loading the item's children failed. */
  loadError: boolean
}

export interface CascaderItemIconProps extends PartProps<CascaderItemIconState, HTMLSpanElement> {}

export interface CascaderEmptyState {}

export interface CascaderEmptyProps extends PartProps<CascaderEmptyState, HTMLDivElement> {}

export interface CascaderStatusState {}

export interface CascaderStatusProps extends PartProps<CascaderStatusState, HTMLDivElement> {}
