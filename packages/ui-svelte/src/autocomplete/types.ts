import type { Snippet } from 'svelte'
import type { ComboboxRootProps } from '../combobox/types'

export type {
  ComboboxTriggerProps as AutocompleteTriggerProps,
  ComboboxTriggerState as AutocompleteTriggerState,
  ComboboxInputProps as AutocompleteInputProps,
  ComboboxInputState as AutocompleteInputState,
  ComboboxInputGroupProps as AutocompleteInputGroupProps,
  ComboboxInputGroupState as AutocompleteInputGroupState,
  ComboboxIconProps as AutocompleteIconProps,
  ComboboxClearProps as AutocompleteClearProps,
  ComboboxClearState as AutocompleteClearState,
  ComboboxListProps as AutocompleteListProps,
  ComboboxListState as AutocompleteListState,
  ComboboxStatusProps as AutocompleteStatusProps,
  ComboboxPortalProps as AutocompletePortalProps,
  ComboboxBackdropProps as AutocompleteBackdropProps,
  ComboboxBackdropState as AutocompleteBackdropState,
  ComboboxPositionerProps as AutocompletePositionerProps,
  ComboboxPositionerState as AutocompletePositionerState,
  ComboboxPopupProps as AutocompletePopupProps,
  ComboboxPopupState as AutocompletePopupState,
  ComboboxArrowProps as AutocompleteArrowProps,
  ComboboxArrowState as AutocompleteArrowState,
  ComboboxGroupProps as AutocompleteGroupProps,
  ComboboxGroupLabelProps as AutocompleteGroupLabelProps,
  ComboboxItemProps as AutocompleteItemProps,
  ComboboxItemState as AutocompleteItemState,
  ComboboxRowProps as AutocompleteRowProps,
  ComboboxCollectionProps as AutocompleteCollectionProps,
  ComboboxEmptyProps as AutocompleteEmptyProps,
  ComboboxSeparatorProps as AutocompleteSeparatorProps,
  ComboboxSeparatorState as AutocompleteSeparatorState,
  ComboboxChangeEventDetails as AutocompleteChangeEventDetails,
  ComboboxHighlightEventDetails as AutocompleteHighlightEventDetails,
  ComboboxOpenChangeEventDetails as AutocompleteOpenChangeEventDetails,
} from '../combobox/types'

type Shared<Value> = Omit<
  ComboboxRootProps<Value>,
  | 'multiple'
  | 'value'
  | 'defaultValue'
  | 'onValueChange'
  | 'valueChangeAction'
  | 'onActionError'
  | 'inputValue'
  | 'defaultInputValue'
  | 'onInputValueChange'
  | 'itemToStringLabel'
  | 'isItemEqualToValue'
  | 'autoComplete'
  | 'autoHighlight'
>

export interface AutocompleteRootProps<Value = any> extends Shared<Value> {
  /** The input value of the autocomplete. Use when controlled. */
  value?: string | number | undefined
  /** The uncontrolled input value of the autocomplete when it's initially rendered. */
  defaultValue?: string | number | undefined
  /** Event handler called when the input value of the autocomplete changes. */
  onValueChange?:
    | ((value: string, details: import('../combobox/types').ComboboxChangeEventDetails) => void)
    | undefined
  /** Which autocomplete behavior to use. */
  mode?: 'list' | 'both' | 'inline' | 'none' | undefined
  /** Whether the first matching item is highlighted automatically while filtering. */
  autoHighlight?: boolean | 'always' | undefined
  /** Whether the highlight stays when the pointer leaves the list. */
  keepHighlight?: boolean | undefined
  /** Whether pressing an item submits the form. */
  submitOnItemClick?: boolean | undefined
  /** Converts an item to the string that fills the input. */
  itemToStringValue?: ((item: any) => string) | undefined
  /** Not a prop of an Autocomplete: the input value is its value. */
  autoComplete?: undefined
  /** Not a prop of an Autocomplete: it has no selection to compare. */
  isItemEqualToValue?: undefined
  children?: Snippet<[{ payload: unknown }]> | undefined
}

export interface AutocompleteValueProps {
  /**
   * Formats the current input value: a snippet that receives it,
   * `{#snippet children(value)}`.
   */
  children?: Snippet<[value: string]> | undefined
}
