'use client'
import type * as React from 'react'
import * as ReactDOM from 'react-dom'
import { searchFieldPrimitive, searchFieldTags } from '@hamur/ui-dom/search-field'
import type { SearchFieldLabels } from '@hamur/ui-core'
import { createParts } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import type {
  BaseUIChangeEventDetails,
  BaseUIGenericEventDetails,
} from '../../internals/createBaseUIEventDetails'
import { useFieldRootContext } from '../../internals/field-root-context/FieldRootContext'
import type { REASONS } from '../../internals/reasons'

export const parts = createParts(searchFieldPrimitive, searchFieldTags)
const RENDERER = { flushSync: ReactDOM.flushSync }

/**
 * Groups the search input, its clear button and its icon, and holds the value.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Search Field](https://base-ui.com/react/components/search-field)
 */
export const SearchFieldRoot = function SearchFieldRoot(props: SearchFieldRoot.Props) {
  const { disabled } = useFieldRootContext()
  return <parts.Root {...(props as object)} fieldDisabled={disabled} renderer={RENDERER} />
} as unknown as React.ForwardRefExoticComponent<
  Omit<SearchFieldRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface SearchFieldRootState {
  /**
   * Whether the field has a value. It waits for the end of an IME composition.
   */
  filled: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the user should be unable to change the value.
   */
  readOnly: boolean
  /**
   * Whether the application is loading results.
   */
  loading: boolean
}

export interface SearchFieldRootProps extends BaseUIComponentProps<'div', SearchFieldRootState> {
  /**
   * The value of the field.
   * This is the controlled counterpart of `defaultValue`.
   */
  value?: string | undefined
  /**
   * The value of the field when it is initially rendered, and the value a form reset restores.
   * This is the uncontrolled counterpart of `value`.
   * @default ''
   */
  defaultValue?: string | undefined
  /**
   * Callback fired before the value changes: on typing, on a press of the clear button, on Escape
   * in a filled field, and when the form is reset.
   */
  onValueChange?:
    | ((value: string, eventDetails: SearchFieldRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Callback fired when Enter is pressed in the input, also with an empty value. When given, Enter
   * does not submit a surrounding form.
   */
  onSearch?: ((value: string, eventDetails: SearchFieldRoot.SearchEventDetails) => void) | undefined
  /**
   * Whether the input and the clear button should ignore user interaction.
   * Merged with the `disabled` of `Field.Root`.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the value. The clear button is not rendered, and
   * Enter and Escape are not handled.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the application is loading results. State only: it sets `data-loading` on every part.
   * @default false
   */
  loading?: boolean | undefined
  /**
   * The texts of the search field: `clear`, the clear button's name when it has no `aria-label` or
   * `aria-labelledby` ("Clear search").
   */
  labels?: Partial<SearchFieldLabels> | undefined
}

export type SearchFieldRootChangeEventReason =
  | typeof REASONS.none
  | typeof REASONS.clearPress
  | typeof REASONS.escapeKey
  | typeof REASONS.formReset
export type SearchFieldRootChangeEventDetails =
  BaseUIChangeEventDetails<SearchFieldRoot.ChangeEventReason>
export type SearchFieldRootSearchEventReason = typeof REASONS.keyboard
export type SearchFieldRootSearchEventDetails =
  BaseUIGenericEventDetails<SearchFieldRoot.SearchEventReason>

export namespace SearchFieldRoot {
  export type State = SearchFieldRootState
  export type Props = SearchFieldRootProps
  export type Labels = SearchFieldLabels
  export type ChangeEventReason = SearchFieldRootChangeEventReason
  export type ChangeEventDetails = SearchFieldRootChangeEventDetails
  export type SearchEventReason = SearchFieldRootSearchEventReason
  export type SearchEventDetails = SearchFieldRootSearchEventDetails
}
