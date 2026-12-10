import { createComponent, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { searchFieldPrimitive, searchFieldTags } from '@hamur/ui-dom/search-field'
import type {
  SearchFieldChangeEventDetails,
  SearchFieldChangeReason,
  SearchFieldLabels,
  SearchFieldSearchEventDetails,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { useFieldContext } from '../internals/field'
import { createParts } from '../internals/primitive'

const RENDERER = {
  flushSync(update: () => void) {
    update()
    flush()
  },
}

export const parts = createParts(searchFieldPrimitive, searchFieldTags, undefined, () => {
  const field = useFieldContext()
  return () => ({ fieldDisabled: field.disabled, renderer: RENDERER })
})

/**
 * Groups the search input, its clear button and its icon, and holds the value.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Search Field](https://base-ui.com/react/components/search-field)
 */
export function SearchFieldRoot(props: SearchFieldRootProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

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

export interface SearchFieldRootProps
  extends
    PartProps<SearchFieldRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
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
    | ((value: string, eventDetails: SearchFieldRootChangeEventDetails) => void)
    | undefined
  /**
   * Callback fired when Enter is pressed in the input, also with an empty value. When given, Enter
   * does not submit a surrounding form.
   */
  onSearch?: ((value: string, eventDetails: SearchFieldRootSearchEventDetails) => void) | undefined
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

export type SearchFieldRootChangeEventReason = SearchFieldChangeReason
export type SearchFieldRootChangeEventDetails = SearchFieldChangeEventDetails
export type SearchFieldRootSearchEventReason = SearchFieldSearchEventDetails['reason']
export type SearchFieldRootSearchEventDetails = SearchFieldSearchEventDetails

export namespace SearchFieldRoot {
  export type State = SearchFieldRootState
  export type Props = SearchFieldRootProps
  export type Labels = SearchFieldLabels
  export type ChangeEventReason = SearchFieldRootChangeEventReason
  export type ChangeEventDetails = SearchFieldRootChangeEventDetails
  export type SearchEventReason = SearchFieldRootSearchEventReason
  export type SearchEventDetails = SearchFieldRootSearchEventDetails
}
