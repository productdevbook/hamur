import type { Snippet } from 'svelte'
import type {
  FieldRootState,
  MentionInputTrigger,
  TokenFieldActions,
  TokenFieldChangeReason,
  TokenFieldInsertEventDetails,
  TokenFieldLabels,
  TokenFieldQuery,
  TokenFieldRootState as CoreTokenFieldRootState,
  TokenFieldToken,
  TokenFieldTokenInit,
  TokenFieldValue,
} from '@hamur/ui-core'
import type { TokenFieldTokenProps } from '@hamur/ui-dom/token-field'
import type {
  ComboboxArrowProps,
  ComboboxArrowState,
  ComboboxChangeEventDetails,
  ComboboxEmptyProps,
  ComboboxGroupLabelProps,
  ComboboxGroupProps,
  ComboboxHighlightEventDetails,
  ComboboxItemProps,
  ComboboxItemState,
  ComboboxListProps,
  ComboboxListState,
  ComboboxPopupProps,
  ComboboxPopupState,
  ComboboxPortalProps,
  ComboboxPositionerProps,
  ComboboxPositionerState,
  ComboboxRowProps,
} from '../combobox/types'
import type {
  ListboxSeparatorProps,
  ListboxSeparatorState,
} from '../internals/ListboxSeparator.svelte'
import type { PartProps } from '../internals/primitive.svelte'
import type { ClassValue, RenderSnippet } from '../internals/Element.svelte'

export interface TokenFieldRootState extends CoreTokenFieldRootState {}

export type TokenFieldRootChangeEventReason = TokenFieldChangeReason
export type TokenFieldRootChangeEventDetails = Omit<ComboboxChangeEventDetails, 'reason'> & {
  reason: TokenFieldRootChangeEventReason
}
export type TokenFieldRootOpenChangeEventDetails = TokenFieldRootChangeEventDetails & {
  /** Prevents the popup from unmounting until the `unmount` action is called. */
  preventUnmountOnClose: () => void
}
export type TokenFieldRootInsertEventDetails = TokenFieldInsertEventDetails
export type TokenFieldRootHighlightEventDetails = ComboboxHighlightEventDetails
export type TokenFieldRootSubmitEventDetails = Omit<ComboboxChangeEventDetails, 'reason'> & {
  reason: 'keyboard'
}
export interface TokenFieldRootActions extends TokenFieldActions {}

export interface TokenFieldRootProps<ItemValue = any> {
  children?: Snippet<[{ payload: unknown }]> | undefined
  /**
   * The content of the field. Use when controlled.
   */
  value?: TokenFieldValue | undefined
  /**
   * The content of the field when it's initially rendered.
   * To render a controlled token field, use the `value` prop instead.
   */
  defaultValue?: TokenFieldValue | undefined
  /**
   * Event handler called when the content of the field changes.
   */
  onValueChange?:
    | ((value: TokenFieldValue, eventDetails: TokenFieldRootChangeEventDetails) => void)
    | undefined
  /**
   * Whether the field takes more than one line.
   * @default false
   */
  multiline?: boolean | undefined
  /**
   * The text shown while the field is empty.
   */
  placeholder?: string | undefined
  /**
   * The characters that start a query: one character, or a list of characters or of
   * `{ char, allowSpaces, startOfLine }`. `null` makes the text at the caret the query.
   * @default '@'
   */
  trigger?: string | readonly (string | MentionInputTrigger)[] | null | undefined
  /**
   * Converts an item to the token, or the text, that replaces the query.
   */
  itemToToken?:
    | ((itemValue: ItemValue, trigger: string) => TokenFieldTokenInit | string)
    | undefined
  /**
   * The text inserted after an item's token, left out when whitespace already follows the caret.
   * @default ' '
   */
  insertSuffix?: string | undefined
  /**
   * Turns typed or pasted text into segments, so that it can become tokens.
   */
  tokenize?: ((text: string) => TokenFieldValue | null | undefined) | undefined
  /**
   * The class and the `data-*` attributes of a token's element.
   */
  getTokenProps?: ((token: TokenFieldToken) => TokenFieldTokenProps | undefined) | undefined
  /**
   * The text a form submits for the content. Defaults to its plain text.
   */
  getFormValue?: ((value: TokenFieldValue) => string) | undefined
  /**
   * Converts an item to the string it is filtered and inserted by.
   * If the shape of the object is `{ value, label }`, the label is used.
   */
  itemToStringValue?: ((itemValue: ItemValue) => string) | undefined
  /**
   * The items to be displayed in the list.
   * Can be either a flat array of items or an array of groups with items.
   */
  items?: readonly any[] | undefined
  /**
   * Filtered items to display in the list, used instead of filtering `items` by the query.
   */
  filteredItems?: readonly any[] | undefined
  /**
   * Filter function used to match items against the query. `null` shows the items as given.
   */
  filter?: any
  /**
   * The maximum number of items to display in the list.
   * @default -1
   */
  limit?: number | undefined
  /**
   * The locale used by the default filter and by word deletion.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * Event handler called when the query the caret is in changes, or ends (`null`).
   */
  onQueryChange?:
    | ((query: TokenFieldQuery | null, eventDetails: TokenFieldRootChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called before an item is inserted. `eventDetails.cancel()` inserts nothing.
   */
  onItemInsert?:
    | ((itemValue: ItemValue, eventDetails: TokenFieldRootInsertEventDetails) => void)
    | undefined
  /**
   * Event handler called on Enter. With it, a multiline field breaks the line with Shift+Enter.
   */
  onSubmit?:
    | ((value: TokenFieldValue, eventDetails: TokenFieldRootSubmitEventDetails) => void)
    | undefined
  /**
   * Event handler called when the popup is opened or closed.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: TokenFieldRootOpenChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called after any animations complete when the popup is opened or closed.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * Callback fired when an item is highlighted or unhighlighted.
   */
  onItemHighlighted?:
    | ((
        highlightedValue: ItemValue | undefined,
        eventDetails: TokenFieldRootHighlightEventDetails,
      ) => void)
    | undefined
  /**
   * Whether the first enabled item is highlighted when the popup opens and when the list
   * changes.
   * @default true
   */
  autoHighlight?: boolean | undefined
  /**
   * Whether the highlighted item should be preserved when the pointer leaves the list.
   * @default false
   */
  keepHighlight?: boolean | undefined
  /**
   * Whether moving the pointer over items should highlight them.
   * @default true
   */
  highlightItemOnHover?: boolean | undefined
  /**
   * Whether to loop keyboard focus back to the first item when the end of the list is reached.
   * @default true
   */
  loopFocus?: boolean | undefined
  /**
   * Whether the items are arranged in a grid.
   * @default false
   */
  grid?: boolean | undefined
  /**
   * Whether the items are being externally virtualized.
   * @default false
   */
  virtualized?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the content.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the field must be filled before the owning form is submitted.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the field.
   */
  form?: string | undefined
  /**
   * The id of the field.
   */
  id?: string | undefined
  /**
   * The texts of the status regions, merged over the English defaults.
   */
  labels?: Partial<TokenFieldLabels> | undefined
  /**
   * A ref to imperative actions: `insertToken`, `insertText`, `insertTrigger`, `clear`, `undo`,
   * `redo`, `close` and `unmount`.
   */
  actionsRef?: { current: TokenFieldRootActions | null } | undefined
}

/** A part's props with the Root state added to the state its functions receive. */
export type TokenFieldPartProps<Props, State> = Omit<Props, 'class' | 'style' | 'render'> & {
  render?: RenderSnippet<State & TokenFieldRootState> | undefined
  class?: ClassValue | ((state: State & TokenFieldRootState) => ClassValue)
  style?:
    | string
    | Record<string, unknown>
    | ((state: State & TokenFieldRootState) => string | Record<string, unknown>)
  ref?: HTMLElement | null
}

export interface TokenFieldInputState extends FieldRootState, TokenFieldRootState {
  /** Indicates which side the popup is positioned relative to its anchor. */
  popupSide: string | null
  /** Present when the filtered list is empty. */
  listEmpty: boolean
  /** Whether the field takes more than one line. */
  multiline: boolean
}

export interface TokenFieldInputProps extends Omit<PartProps<TokenFieldInputState>, 'children'> {
  id?: string | undefined
  /** Whether the component should ignore user interaction. */
  disabled?: boolean | undefined
}

export type TokenFieldPortalState = {}
export type TokenFieldPortalProps = TokenFieldPartProps<ComboboxPortalProps, TokenFieldPortalState>

export type TokenFieldPositionerState = ComboboxPositionerState
export type TokenFieldPositionerProps = TokenFieldPartProps<
  ComboboxPositionerProps,
  TokenFieldPositionerState
>

export type TokenFieldPopupState = ComboboxPopupState
export type TokenFieldPopupProps = TokenFieldPartProps<ComboboxPopupProps, TokenFieldPopupState>

export type TokenFieldArrowState = ComboboxArrowState
export type TokenFieldArrowProps = TokenFieldPartProps<ComboboxArrowProps, TokenFieldArrowState>

export type TokenFieldListState = ComboboxListState
export type TokenFieldListProps = TokenFieldPartProps<ComboboxListProps, TokenFieldListState>

export type TokenFieldItemState = ComboboxItemState
export type TokenFieldItemProps = TokenFieldPartProps<ComboboxItemProps, TokenFieldItemState>

export type TokenFieldEmptyState = {}
export type TokenFieldEmptyProps = TokenFieldPartProps<ComboboxEmptyProps, TokenFieldEmptyState>

export type TokenFieldGroupState = {}
export type TokenFieldGroupProps = TokenFieldPartProps<ComboboxGroupProps, TokenFieldGroupState>

export type TokenFieldGroupLabelState = {}
export type TokenFieldGroupLabelProps = TokenFieldPartProps<
  ComboboxGroupLabelProps,
  TokenFieldGroupLabelState
>

export type TokenFieldRowState = {}
export type TokenFieldRowProps = TokenFieldPartProps<ComboboxRowProps, TokenFieldRowState>

export type TokenFieldSeparatorState = ListboxSeparatorState
export type TokenFieldSeparatorProps = TokenFieldPartProps<
  ListboxSeparatorProps,
  TokenFieldSeparatorState
>
