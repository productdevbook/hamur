'use client'
import * as React from 'react'
import { setActionScope } from '@hamur/ui-core/action'
import type { ActionDetails } from '@hamur/ui-core/action'
import { comboboxKind, comboboxPrimitive, comboboxTags } from '@hamur/ui-dom/combobox-primitive'
import { useFieldRootContext } from '../../internals/field-root-context/FieldRootContext'
import { useLabelableId } from '../../internals/labelable-provider/useLabelableId'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'
import { comboboxRootCapability } from './comboboxRootCapability'
import type { AriaCombobox, AriaComboboxState } from './types'

/** The parts of the primitive; Autocomplete's parts are these, on its own root. */
export const comboboxParts = anchoredPopupParts(
  comboboxPrimitive,
  comboboxTags,
  'Combobox',
  comboboxRootCapability(comboboxKind),
)

const Root = comboboxParts.Root

// An action prop runs in a Transition, as React's `*Action` props do (decision 210, row 18).
setActionScope(React.startTransition)

/**
 * Groups all parts of the combobox.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxRoot<Value, Multiple extends boolean | undefined = false, Item = Value>(
  props: ComboboxRoot.Props<Value, Multiple, Item>,
): React.JSX.Element {
  const id = useLabelableId({ id: props.id })
  const name = useFieldRootContext().name ?? props.name
  return <Root {...(props as object)} id={id} name={name} />
}

type ModeFromMultiple<Multiple extends boolean | undefined> = Multiple extends true
  ? 'multiple'
  : 'single'

type ComboboxInputValue<Value, Multiple extends boolean | undefined> = Multiple extends true
  ? readonly Value[]
  : Value

type ComboboxOutputValue<Value, Multiple extends boolean | undefined> = Multiple extends true
  ? Value[]
  : Value

export type ComboboxRootProps<
  Value,
  Multiple extends boolean | undefined = false,
  Item = Value,
> = Omit<
  AriaCombobox.Props<Value, ModeFromMultiple<Multiple>, Item>,
  | 'fillInputOnItemPress'
  | 'autoComplete'
  | 'formAutoComplete'
  | 'submitOnItemClick'
  | 'autoHighlight'
  | 'keepHighlight'
  | 'highlightItemOnHover'
  | 'itemToStringLabel'
  | 'itemToStringValue'
  | 'isItemEqualToValue'
  // Different names
  | 'selectionMode'
  | 'defaultSelectedValue'
  | 'selectedValue'
  | 'onSelectedValueChange'
  // Custom JSDoc
  | 'actionsRef'
  | 'onOpenChange'
  | 'onInputValueChange'
  | 'onItemHighlighted'
> & {
  /**
   * Whether multiple items can be selected.
   * @default false
   */
  multiple?: Multiple | undefined
  /**
   * Provides a hint to the browser for autofill.
   * @see https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/autocomplete
   */
  autoComplete?: string | undefined
  /**
   * Whether the first matching item is highlighted automatically while filtering.
   * @default false
   */
  autoHighlight?: boolean | undefined
  /**
   * Whether moving the pointer over items should highlight them.
   * Disabling this prop allows CSS `:hover` to be differentiated from the `:focus` (`data-highlighted`) state.
   * @default true
   */
  highlightItemOnHover?: boolean | undefined
  /**
   * When the item values are objects (`<Combobox.Item value={object}>`), this function converts the object value to a string representation for display in the input.
   * If the shape of the object is `{ value, label }`, the label will be used automatically without needing to specify this prop.
   * With a `createItems()` collection, this receives the derived value, and the collection's
   * `getLabel` takes precedence for values it can resolve.
   */
  itemToStringLabel?: ((itemValue: Value) => string) | undefined
  /**
   * When the item values are objects (`<Combobox.Item value={object}>`), this function converts the object value to a string representation for form submission.
   * If the shape of the object is `{ value, label }`, the value will be used automatically without needing to specify this prop.
   * With a `createItems()` collection, this receives the derived value.
   */
  itemToStringValue?: ((itemValue: Value) => string) | undefined
  /**
   * Custom comparison logic used to determine if a combobox item value matches the current selected value. Useful when item values are objects without matching referentially.
   * With a `createItems()` collection, both arguments are derived values.
   * Defaults to `Object.is` comparison.
   */
  isItemEqualToValue?: ((itemValue: Value, value: Value) => boolean) | undefined
  /**
   * The uncontrolled selected value of the combobox when it's initially rendered.
   *
   * To render a controlled combobox, use the `value` prop instead.
   */
  defaultValue?: ComboboxInputValue<Value, Multiple> | null | undefined
  /**
   * A ref to imperative actions.
   * - `unmount`: Ends the closing phase of the combobox after an externally controlled closing animation finishes.
   * Call `preventUnmountOnClose()` in `onOpenChange` first, otherwise the combobox completes closing on its own.
   * Whether it leaves the DOM is decided by `keepMounted` on the portal.
   * - `close`: Closes the combobox imperatively when called.
   */
  actionsRef?: React.RefObject<ComboboxRoot.Actions | null> | undefined
  /**
   * Event handler called when the popup is opened or closed.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: ComboboxRoot.OpenChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called when the input value changes.
   */
  onInputValueChange?:
    | ((inputValue: string, eventDetails: ComboboxRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Callback fired when an item is highlighted or unhighlighted.
   * Receives the highlighted item value (or `undefined` if no item is highlighted) and event details with a `reason` property describing why the highlight changed.
   * The `reason` can be:
   * - `'keyboard'`: the highlight changed due to keyboard navigation.
   * - `'pointer'`: the highlight changed due to pointer hovering. The event may be a `MouseEvent`
   *   rather than a `PointerEvent`.
   * - `'none'`: the highlight changed for another reason, such as typing, `autoHighlight`, the
   *   item list changing, or the popup opening or closing.
   */
  onItemHighlighted?:
    | ((
        highlightedValue: Value | undefined,
        eventDetails: ComboboxRoot.HighlightEventDetails,
      ) => void)
    | undefined
  /**
   * The selected value of the combobox. Use when controlled.
   */
  value?: ComboboxInputValue<Value, Multiple> | null | undefined
  /**
   * Event handler called when the selected value of the combobox changes.
   */
  onValueChange?:
    | ((
        value: ComboboxOutputValue<Value, Multiple> | (Multiple extends true ? never : null),
        eventDetails: ComboboxRoot.ChangeEventDetails,
      ) => void)
    | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the combobox shows the new value and its parts have
   * `data-pending`; when it rejects, the combobox shows the last confirmed value again.
   * It runs inside `startTransition`.
   */
  valueChangeAction?:
    | ((
        value: ComboboxOutputValue<Value, Multiple> | (Multiple extends true ? never : null),
        eventDetails: ActionDetails<ComboboxRoot.ChangeEventDetails>,
      ) => unknown)
    | undefined
  /**
   * Called with the reason when `valueChangeAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?:
    | ((error: unknown, eventDetails: ComboboxRoot.ChangeEventDetails) => void)
    | undefined
}

export interface ComboboxRootState extends AriaComboboxState {}

export type ComboboxRootActions = AriaCombobox.Actions

export type ComboboxRootOpenChangeEventDetails = AriaCombobox.OpenChangeEventDetails

export type ComboboxRootChangeEventReason = AriaCombobox.ChangeEventReason
export type ComboboxRootChangeEventDetails = AriaCombobox.ChangeEventDetails

export type ComboboxRootHighlightEventReason = AriaCombobox.HighlightEventReason
export type ComboboxRootHighlightEventDetails = AriaCombobox.HighlightEventDetails

export namespace ComboboxRoot {
  export type Props<
    Value,
    Multiple extends boolean | undefined = false,
    Item = Value,
  > = ComboboxRootProps<Value, Multiple, Item>
  export type State = ComboboxRootState
  export type Actions = ComboboxRootActions
  export type ChangeEventReason = ComboboxRootChangeEventReason
  export type ChangeEventDetails = ComboboxRootChangeEventDetails
  export type OpenChangeEventDetails = ComboboxRootOpenChangeEventDetails
  export type HighlightEventReason = ComboboxRootHighlightEventReason
  export type HighlightEventDetails = ComboboxRootHighlightEventDetails
}
