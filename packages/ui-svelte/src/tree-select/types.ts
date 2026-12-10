import type { Snippet } from 'svelte'
import type {
  ChangeEventDetails,
  TreeCascadeValue,
  TreeLabels,
  TreeOrientation,
} from '@hamur/ui-core'
import type { PartProps, RenderSnippet } from '../internals/Element.svelte'
import type {
  PopoverPopupProps,
  PopoverPopupState,
  PopoverPositionerProps,
  PopoverPositionerState,
  PopoverRootActions,
  PopoverTriggerState,
} from '../popover/types'
import type {
  TreeRootChangeEventDetails,
  TreeRootExpandedChangeEventDetails,
  TreeRootHighlightEventDetails,
} from '../tree/types'

export type TreeSelectRootChangeEventReason = 'item-press' | 'clear-press' | 'none'
export type TreeSelectRootChangeEventDetails = Omit<TreeRootChangeEventDetails, 'reason'> & {
  reason: TreeSelectRootChangeEventReason
}
export type TreeSelectRootOpenChangeEventReason =
  | 'trigger-press'
  | 'outside-press'
  | 'escape-key'
  | 'focus-out'
  | 'item-press'
  | 'list-navigation'
  | 'close-press'
  | 'imperative-action'
  | 'none'
export type TreeSelectRootOpenChangeEventDetails =
  ChangeEventDetails<TreeSelectRootOpenChangeEventReason>
export type TreeSelectRootInputValueChangeEventReason = 'input-change' | 'input-clear'
export type TreeSelectRootInputValueChangeEventDetails =
  ChangeEventDetails<TreeSelectRootInputValueChangeEventReason>

export interface TreeSelectRootProps<Value = any> {
  children?: Snippet | undefined
  /** The id of the field control, for the hidden input. */
  id?: string | undefined
  /**
   * The value of the tree select. Use when controlled.
   * An array when `multiple` is `true`; with `cascade`, in the `cascadeValue` form.
   */
  value?: Value | readonly Value[] | null | undefined
  /** The uncontrolled value when initially rendered. */
  defaultValue?: Value | readonly Value[] | null | undefined
  /** Event handler called when the value changes. */
  onValueChange?: ((value: any, eventDetails: TreeSelectRootChangeEventDetails) => void) | undefined
  /**
   * Whether multiple items can be selected. The popup stays open after a selection.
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
   * Whether items can be selected. An item's own `selectable` overrides it.
   * @default true
   */
  selectable?: boolean | undefined
  /**
   * Whether the last selected item of a `multiple` tree select cannot be deselected.
   * @default false
   */
  disallowEmptySelection?: boolean | undefined
  /** The values of the open items. Use when controlled. */
  expanded?: readonly Value[] | undefined
  /** The values of the items open when initially rendered. */
  defaultExpanded?: readonly Value[] | undefined
  /** Event handler called when items open or close. */
  onExpandedChange?:
    | ((expanded: Value[], eventDetails: TreeRootExpandedChangeEventDetails) => void)
    | undefined
  /**
   * Whether a press on a parent's row toggles it as well as selecting it.
   * @default true
   */
  expandOnPress?: boolean | undefined
  /** Called when an item whose children are not loaded is expanded. Filtering never loads. */
  loadChildren?:
    | ((item: Value, options: { signal: AbortSignal }) => Promise<readonly Value[] | void>)
    | undefined
  /** Called when `loadChildren` rejects. */
  onLoadChildrenError?: ((item: Value, error: unknown) => void) | undefined
  /** The whole tree as data, so the value text and the filter know unmounted items. */
  items?: readonly Value[] | undefined
  /**
   * The children of an item of `items`: an array, `null` (not loaded) or `undefined` (a leaf).
   */
  getItemChildren?: ((item: Value) => readonly Value[] | null | undefined) | undefined
  /**
   * Whether the app renders only some rows (a virtualizer).
   * @default false
   */
  virtualized?: boolean | undefined
  /** Virtualized only: called when navigation moves to a row that is not mounted. */
  onItemHighlighted?:
    | ((item: Value, eventDetails: TreeRootHighlightEventDetails) => void)
    | undefined
  /** Converts an item to its text, for the value text, typeahead and the filter. */
  itemToStringLabel?: ((item: Value) => string) | undefined
  /** Converts an item value to a string for form submission. */
  itemToStringValue?: ((item: Value) => string) | undefined
  /** Custom comparison logic used to determine if an item value matches the current value. */
  isItemEqualToValue?: ((itemValue: Value, value: Value) => boolean) | undefined
  /** Whether an item of `items` is disabled, for items that are not mounted. */
  isItemDisabled?: ((item: Value) => boolean) | undefined
  /** Event handler called when the highlighted item changes. */
  onHighlightChange?: ((value: Value | null) => void) | undefined
  /**
   * Whether Down on the last item moves to the first, and Up on the first to the last.
   * @default false
   */
  loopFocus?: boolean | undefined
  /** Whether the popup is open. Use when controlled. */
  open?: boolean | undefined
  /**
   * Whether the popup is initially open.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /** Event handler called when the popup opens or closes. */
  onOpenChange?:
    | ((open: boolean, eventDetails: TreeSelectRootOpenChangeEventDetails) => void)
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
  /** The text of `TreeSelect.Input`. Use when controlled. */
  inputValue?: string | undefined
  /** The text of `TreeSelect.Input` when initially rendered. */
  defaultInputValue?: string | undefined
  /** Event handler called when the text of `TreeSelect.Input` changes. */
  onInputValueChange?:
    | ((value: string, eventDetails: TreeSelectRootInputValueChangeEventDetails) => void)
    | undefined
  /**
   * Whether an item matches the Input's text. By default, a locale-aware, case and diacritic
   * insensitive "contains" over the item's text. `null` leaves filtering to the app.
   */
  filter?:
    | null
    | ((item: Value, query: string, itemToString?: (item: Value) => string) => boolean)
    | undefined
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
  /** The texts of the tree's status region. */
  labels?: Partial<TreeLabels> | undefined
}

export interface TreeSelectTriggerState extends PopoverTriggerState {}

export interface TreeSelectTriggerProps extends PartProps<
  TreeSelectTriggerState,
  HTMLButtonElement
> {
  disabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`.
   * @default true
   */
  nativeButton?: boolean | undefined
  /** The id of the trigger. */
  id?: string | undefined
}

export interface TreeSelectValueState {
  /** Whether no value is selected, so the placeholder shows. */
  placeholder: boolean
}

export interface TreeSelectValueProps extends Omit<
  PartProps<TreeSelectValueState, HTMLSpanElement>,
  'children'
> {
  render?: RenderSnippet<TreeSelectValueState> | undefined
  ref?: HTMLElement | null
  /**
   * What to show for the value instead of the item labels: a snippet that receives the value,
   * `{#snippet children(value)}`.
   */
  children?: Snippet<[value: any]> | undefined
  /** What to show while no value is selected: text or a snippet. */
  placeholder?: string | Snippet | undefined
}

export interface TreeSelectIconState {
  /** Whether the popup is open. */
  open: boolean
}

export interface TreeSelectIconProps extends PartProps<TreeSelectIconState, HTMLSpanElement> {}

export interface TreeSelectClearState {
  /** Whether the tree select is disabled or read-only. */
  disabled: boolean
}

export interface TreeSelectClearProps extends PartProps<TreeSelectClearState, HTMLButtonElement> {
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface TreeSelectPositionerState extends PopoverPositionerState {}

export interface TreeSelectPositionerProps extends PopoverPositionerProps {
  /**
   * How to align the popup relative to the specified side.
   * @default 'start'
   */
  align?: PopoverPositionerProps['align']
}

export interface TreeSelectPopupState extends PopoverPopupState {}

export interface TreeSelectPopupProps extends PopoverPopupProps {}

export interface TreeSelectInputState {
  /** Whether the tree select is disabled. */
  disabled: boolean
  /** Whether the popup is open. */
  open: boolean
}

export interface TreeSelectInputProps extends PartProps<TreeSelectInputState, HTMLInputElement> {}

export interface TreeSelectTreeState {
  /** Whether the tree select is disabled. */
  disabled: boolean
  /** Whether the value cannot change. */
  readOnly: boolean
  /** Whether a value is required. */
  required: boolean
  /** Whether multiple items can be selected. */
  multiple: boolean
  /** Whether checking an item checks its descendants. */
  cascade: boolean
  /** The orientation of the tree. */
  orientation: TreeOrientation
  /** Whether the tree has no items. */
  empty: boolean
  /** Whether a keyboard move is pending (never in a tree select). */
  moving: boolean
}

export interface TreeSelectTreeProps extends PartProps<TreeSelectTreeState, HTMLDivElement> {
  id?: string | undefined
}

export interface TreeSelectEmptyState {}

export interface TreeSelectEmptyProps extends PartProps<TreeSelectEmptyState, HTMLDivElement> {}

export interface TreeSelectStatusState {}

export interface TreeSelectStatusProps extends PartProps<TreeSelectStatusState, HTMLDivElement> {}
