import type {
  FieldRootState,
  SearchFieldChangeEventDetails,
  SearchFieldChangeReason,
  SearchFieldInputType,
  SearchFieldLabels,
  SearchFieldSearchEventDetails,
} from '@hamur/ui-core'
import type { HTMLInputAttributes } from 'svelte/elements'
import type { PartProps } from '../internals/primitive.svelte'

export type SearchFieldRootLabels = SearchFieldLabels
export type SearchFieldRootChangeEventReason = SearchFieldChangeReason
export type SearchFieldRootChangeEventDetails = SearchFieldChangeEventDetails
export type SearchFieldRootSearchEventReason = SearchFieldSearchEventDetails['reason']
export type SearchFieldRootSearchEventDetails = SearchFieldSearchEventDetails

export interface SearchFieldRootState {
  /** Whether the field has a value. It waits for the end of an IME composition. */
  filled: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether the user should be unable to change the value. */
  readOnly: boolean
  /** Whether the application is loading results. */
  loading: boolean
}

export interface SearchFieldRootProps extends PartProps<SearchFieldRootState> {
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
   * Callback fired before the value changes: on typing, on a press of the clear button, on
   * Escape in a filled field, and when the form is reset.
   */
  onValueChange?:
    | ((value: string, eventDetails: SearchFieldRootChangeEventDetails) => void)
    | undefined
  /**
   * Callback fired when Enter is pressed in the input, also with an empty value. When given,
   * Enter does not submit a surrounding form.
   */
  onSearch?: ((value: string, eventDetails: SearchFieldRootSearchEventDetails) => void) | undefined
  /**
   * Whether the input and the clear button should ignore user interaction.
   * Merged with the `disabled` of `Field.Root`.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the value. The clear button is not rendered,
   * and Enter and Escape are not handled.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the application is loading results. State only: it sets `data-loading` on every
   * part.
   * @default false
   */
  loading?: boolean | undefined
  /**
   * The texts of the search field: `clear`, the clear button's name when it has no
   * `aria-label` or `aria-labelledby` ("Clear search").
   */
  labels?: Partial<SearchFieldLabels> | undefined
}

export interface SearchFieldInputState extends FieldRootState {
  disabled: boolean
  /** Whether the user should be unable to change the value. */
  readOnly: boolean
  /** Whether the application is loading results. */
  loading: boolean
}

export interface SearchFieldInputProps
  extends
    PartProps<SearchFieldInputState>,
    Omit<
      HTMLInputAttributes,
      | keyof PartProps
      | 'id'
      | 'name'
      | 'type'
      | 'inputmode'
      | 'enterkeyhint'
      | 'autocomplete'
      | 'autocapitalize'
      | 'autocorrect'
      | 'spellcheck'
      | 'dirname'
    > {
  id?: string | undefined
  name?: string | undefined
  autofocus?: boolean | undefined
  /**
   * The input's type. `'text'` gets `role="searchbox"`; `'search'` has that role natively and
   * draws the browser's own clear control unless CSS hides it.
   * @default 'text'
   */
  type?: SearchFieldInputType | undefined
  /**
   * The virtual keyboard to show.
   * @default 'search'
   */
  inputMode?: string | undefined
  /**
   * The label of the virtual keyboard's Enter key. Use `'done'` for a field that only filters.
   * @default 'search'
   */
  enterKeyHint?: string | undefined
  /**
   * The `autocomplete` token list. Use `'on'` to restore the browser's history of searches.
   * @default 'off'
   */
  autoComplete?: string | undefined
  /**
   * The `autocapitalize` hint for virtual keyboards.
   * @default 'off'
   */
  autoCapitalize?: string | undefined
  /**
   * The `autocorrect` hint for virtual keyboards.
   * @default 'off'
   */
  autoCorrect?: string | undefined
  /**
   * Whether the browser checks the spelling of the value.
   * @default false
   */
  spellCheck?: boolean | 'true' | 'false' | undefined
  /**
   * The name under which the form submits the text direction of the value.
   */
  dirName?: string | undefined
}

export interface SearchFieldClearState {
  /** Whether the clear button is shown: the field has something to clear and is not read-only. */
  visible: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether the application is loading results. */
  loading: boolean
}

export interface SearchFieldClearProps extends PartProps<SearchFieldClearState> {
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
  /**
   * Whether the clear button stays mounted while there is nothing to clear, with
   * `data-visible` absent.
   * @default false
   */
  keepMounted?: boolean | undefined
  /**
   * Whether the clear button should ignore user interaction. Added to the Root's and the
   * Field's `disabled`.
   * @default false
   */
  disabled?: boolean | undefined
}

export interface SearchFieldIconState {
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether the application is loading results. */
  loading: boolean
}

export interface SearchFieldIconProps extends PartProps<SearchFieldIconState> {}
