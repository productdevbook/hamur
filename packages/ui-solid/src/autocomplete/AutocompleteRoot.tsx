import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import {
  autocompleteKind,
  autocompletePrimitive,
  autocompleteTags,
} from '@hamur/ui-dom/autocomplete'
import { comboboxRoot, fieldIdentity } from '../combobox/ComboboxRoot'
import type { ComboboxSharedProps } from '../combobox/ComboboxRoot'
import { anchoredPopupParts } from '../internals/primitive-popup-anchored'
import type { ComboboxChangeEventDetails } from '../combobox/store'

export const parts = anchoredPopupParts(
  autocompletePrimitive,
  autocompleteTags,
  'Autocomplete',
  undefined,
  comboboxRoot(autocompleteKind),
  fieldIdentity,
)

export interface AutocompleteRootProps extends Omit<ComboboxSharedProps, 'autoComplete'> {
  /** The input value of the autocomplete. Use when controlled. */
  value?: string | number | undefined
  /**
   * The uncontrolled input value of the autocomplete when it's initially rendered.
   *
   * To render a controlled autocomplete, use the `value` prop instead.
   */
  defaultValue?: string | number | undefined
  /** Event handler called when the input value of the autocomplete changes. */
  onValueChange?: ((value: string, details: ComboboxChangeEventDetails) => void) | undefined
  /**
   * Controls how the autocomplete behaves with respect to list filtering and inline
   * autocompletion.
   * @default 'list'
   */
  mode?: 'list' | 'both' | 'inline' | 'none' | undefined
  /**
   * Whether the highlight is kept while the pointer leaves the items.
   * @default false
   */
  keepHighlight?: boolean | undefined
  /**
   * Whether clicking an item submits the owning form.
   * @default false
   */
  submitOnItemClick?: boolean | undefined
  /**
   * When the item values are objects (`<Autocomplete.Item value={object}>`), this function
   * converts the object value to a string representation for both display in the input and form
   * submission.
   */
  itemToStringValue?: ((item: any) => string) | undefined
}

/**
 * Groups all parts of the autocomplete.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Autocomplete](https://base-ui.com/react/components/autocomplete)
 */
export function AutocompleteRoot(props: AutocompleteRootProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}
