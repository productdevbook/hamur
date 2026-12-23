import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  MentionInputTrigger,
  TokenFieldActions,
  TokenFieldChangeEventDetails,
  TokenFieldChangeReason,
  TokenFieldInsertEventDetails,
  TokenFieldLabels,
  TokenFieldQuery,
  TokenFieldRootState as CoreTokenFieldRootState,
  TokenFieldSubmitEventDetails,
  TokenFieldToken,
  TokenFieldTokenInit,
  TokenFieldValue,
} from '@hamur/ui-core'
import { tokenFieldKind, tokenFieldPrimitive, tokenFieldTags } from '@hamur/ui-dom/token-field'
import type { TokenFieldTokenProps } from '@hamur/ui-dom/token-field'
import type { AutocompleteRootProps } from '../autocomplete/AutocompleteRoot'
import { comboboxRoot, fieldIdentity } from '../combobox/ComboboxRoot'
import type {
  ComboboxHighlightEventDetails,
  ComboboxOpenChangeEventDetails,
} from '../combobox/store'
import { usePart } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { anchoredPopupParts } from '../internals/primitive-popup-anchored'

const combobox = comboboxRoot(tokenFieldKind, 'textarea')

/** The Combobox's root, and the two status regions the controller announces into after it. */
const tokenFieldRoot: RootCapability = (instance, options, props) => {
  const base = combobox(instance, options, props)
  return {
    ...base,
    after: () => [
      base.after?.(),
      usePart(instance, 'status', {}, 'div'),
      usePart(instance, 'tokenStatus', {}, 'div'),
    ],
  }
}

export const parts = anchoredPopupParts(
  tokenFieldPrimitive,
  tokenFieldTags,
  'TokenField',
  undefined,
  tokenFieldRoot,
  fieldIdentity,
)

/**
 * Groups all parts of the token field.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Token Field](https://base-ui.com/react/components/token-field)
 */
export function TokenFieldRoot(props: TokenFieldRootProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface TokenFieldRootState extends CoreTokenFieldRootState {}

export type TokenFieldRootChangeEventReason = TokenFieldChangeReason
export type TokenFieldRootChangeEventDetails = TokenFieldChangeEventDetails
export type TokenFieldRootOpenChangeEventDetails = ComboboxOpenChangeEventDetails
export type TokenFieldRootInsertEventDetails = TokenFieldInsertEventDetails
export type TokenFieldRootSubmitEventDetails = TokenFieldSubmitEventDetails
export type TokenFieldRootHighlightEventDetails = ComboboxHighlightEventDetails
export interface TokenFieldRootActions extends TokenFieldActions {}

export interface TokenFieldRootProps<ItemValue = any> {
  children?: JSX.Element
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
  filter?: AutocompleteRootProps['filter']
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

export namespace TokenFieldRoot {
  export type Props<ItemValue = any> = TokenFieldRootProps<ItemValue>
  export type State = TokenFieldRootState
  export type Actions = TokenFieldRootActions
  export type ChangeEventReason = TokenFieldRootChangeEventReason
  export type ChangeEventDetails = TokenFieldRootChangeEventDetails
  export type OpenChangeEventDetails = TokenFieldRootOpenChangeEventDetails
  export type InsertEventDetails = TokenFieldRootInsertEventDetails
  export type SubmitEventDetails = TokenFieldRootSubmitEventDetails
  export type HighlightEventDetails = TokenFieldRootHighlightEventDetails
}
