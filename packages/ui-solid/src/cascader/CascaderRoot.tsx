import { createEffect, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  CascaderLabels,
  ChangeEventDetails as CoreChangeEventDetails,
  TreeCascadeValue,
} from '@hamur/ui-core'
import {
  CascaderFieldLink,
  cascaderColumnsOf,
  cascaderPrimitive,
  cascaderValueOf,
} from '@hamur/ui-dom/cascader'
import type {
  CascaderHighlightDetails,
  CascaderOptions,
  CascaderView,
} from '@hamur/ui-dom/cascader'
import { createPickerRoot } from '../internals/picker'
import { useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import type { RefInput } from '../internals/refs'
import { useTreeForm } from '../internals/tree-form'
import type { PopoverRootActions } from '../popover/PopoverRoot'
import { cascaderApi } from './context'

const selectValue = (state: CascaderView, options: CascaderOptions) =>
  cascaderValueOf(state, options)
const selectRevision = (state: CascaderView) => state.revision
const selectInputValue = (state: CascaderView) => state.inputValue
const selectHasInput = (state: CascaderView) => state.hasInput
const selectOpen = (_: CascaderView, options: CascaderOptions) => options.open

/**
 * The Root's Field side and the hidden inputs after its children, and the sync after each commit
 * of what the controller's answers follow: the highlight, the loads and the focus follow what the
 * columns rendered.
 */
const cascaderCapability: RootCapability = (instance, options, props) => {
  const api = cascaderApi(instance)
  const revision = useSelect(instance, selectRevision)
  const after = useTreeForm({
    props: options,
    link: new CascaderFieldLink(instance),
    controller: api.controller,
    value: useSelect(instance, selectValue),
    revision,
    focus() {
      const { trigger } = (instance.state as unknown as CascaderView).box
      if (trigger) trigger.focus()
      else api.controller.focusHighlighted()
    },
  })
  const columns = useSelect(instance, cascaderColumnsOf)
  const inputValue = useSelect(instance, selectInputValue)
  const hasInput = useSelect(instance, selectHasInput)
  const open = useSelect(instance, selectOpen)
  createEffect(
    () => [columns(), revision(), inputValue(), hasInput(), open()] as const,
    () => untrack(() => api.sync()),
  )
  return { props, after }
}

const Root = createPickerRoot(cascaderPrimitive, {
  capability: cascaderCapability,
  provider: false,
  modal: true,
  direction: true,
})

/**
 * Groups all parts of the cascader: a trigger that opens columns of a hierarchy in a popup, or the
 * columns alone, inline. Doesn't render its own HTML element, only the form inputs.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export function CascaderRoot<Value = any>(props: CascaderRootProps<Value>): JSX.Element {
  return Root(props as unknown as Record<string, unknown>)
}

export type CascaderRootChangeEventReason = 'item-press' | 'clear-press' | 'form-reset'

export type CascaderRootChangeEventDetails =
  CoreChangeEventDetails<CascaderRootChangeEventReason> & {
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
  CoreChangeEventDetails<CascaderRootOpenChangeEventReason>

export type CascaderRootInputValueChangeEventReason = 'input-change' | 'input-clear'

export type CascaderRootInputValueChangeEventDetails =
  CoreChangeEventDetails<CascaderRootInputValueChangeEventReason>

export type CascaderRootHighlightEventDetails = CascaderHighlightDetails

export interface CascaderRootProps<Value = any> {
  children?: JSX.Element
  /**
   * The id of the field control, for the hidden input.
   */
  id?: string | undefined
  /**
   * The items of the first column.
   */
  items: readonly Value[]
  /**
   * The children of an item: an array (a parent), `null` (a parent not loaded) or `undefined`
   * (a leaf).
   */
  getItemChildren?: ((item: Value) => readonly Value[] | null | undefined) | undefined
  /**
   * The selected item, or items with `multiple`. Use when controlled.
   */
  value?: Value | readonly Value[] | null | undefined
  /**
   * The selected item, or items with `multiple`, when initially rendered.
   * @default null
   */
  defaultValue?: Value | readonly Value[] | null | undefined
  /**
   * Event handler called when the value changes.
   */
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
  /**
   * Whether an item can be chosen. When given, it decides alone.
   */
  isItemSelectable?: ((item: Value) => boolean) | undefined
  /**
   * Whether an item is disabled; its descendants are too.
   */
  isItemDisabled?: ((item: Value) => boolean) | undefined
  /**
   * Converts an item to its text: ItemText, typeahead, the path text and values not in the data.
   */
  itemToStringLabel?: ((item: Value) => string) | undefined
  /**
   * Converts an item to a string for form submission.
   */
  itemToStringValue?: ((item: Value) => string) | undefined
  /**
   * Custom comparison logic used to determine if an item matches the value.
   */
  isItemEqualToValue?: ((itemValue: Value, value: Value) => boolean) | undefined
  /**
   * Called when the highlight lands on a parent whose children are `null`.
   */
  loadChildren?:
    | ((item: Value, options: { signal: AbortSignal }) => Promise<readonly Value[] | void>)
    | undefined
  /**
   * Called when `loadChildren` rejects.
   */
  onLoadChildrenError?: ((item: Value, error: unknown) => void) | undefined
  /**
   * The highlighted item, which decides the open path. Use when controlled.
   */
  highlightedValue?: Value | undefined
  /**
   * Event handler called when the highlight moves.
   */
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
  /**
   * The text of `Cascader.Input`. Use when controlled.
   */
  inputValue?: string | undefined
  /**
   * The text of `Cascader.Input` when initially rendered.
   * @default ''
   */
  defaultInputValue?: string | undefined
  /**
   * Event handler called when the text of `Cascader.Input` changes.
   */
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
  /**
   * The results to show while there is a query, in place of filtering.
   */
  filteredItems?: readonly Value[] | undefined
  /**
   * Whether the app renders only the visible items of each column.
   * @default false
   */
  virtualized?: boolean | undefined
  /**
   * Whether the popup is open. Use when controlled.
   */
  open?: boolean | undefined
  /**
   * Whether the popup is initially open.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /**
   * Event handler called when the popup opens or closes.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: CascaderRootOpenChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called after any animations complete when the popup opens or closes.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * A ref to imperative actions.
   */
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
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden inputs.
   */
  form?: string | undefined
  /**
   * A ref to access the hidden input element.
   */
  inputRef?: RefInput<HTMLInputElement>
  /**
   * The texts of the status region.
   */
  labels?: Partial<CascaderLabels> | undefined
}

export namespace CascaderRoot {
  export type Props<Value = any> = CascaderRootProps<Value>
  export type ChangeEventReason = CascaderRootChangeEventReason
  export type ChangeEventDetails = CascaderRootChangeEventDetails
  export type OpenChangeEventReason = CascaderRootOpenChangeEventReason
  export type OpenChangeEventDetails = CascaderRootOpenChangeEventDetails
  export type InputValueChangeEventReason = CascaderRootInputValueChangeEventReason
  export type InputValueChangeEventDetails = CascaderRootInputValueChangeEventDetails
  export type HighlightEventDetails = CascaderRootHighlightEventDetails
}
