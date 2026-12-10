import type { Snippet } from 'svelte'
import type {
  FieldRootState,
  MentionInputActions,
  MentionInputChangeReason,
  MentionInputInsertEventDetails,
  MentionInputLabels,
  MentionInputQuery,
  MentionInputRootState as CoreMentionInputRootState,
  MentionInputTrigger,
} from '@hamur/ui-core'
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

export interface MentionInputRootState extends CoreMentionInputRootState {}

export type MentionInputRootChangeEventReason = MentionInputChangeReason
export type MentionInputRootChangeEventDetails = Omit<ComboboxChangeEventDetails, 'reason'> & {
  reason: MentionInputRootChangeEventReason
}
export type MentionInputRootOpenChangeEventDetails = MentionInputRootChangeEventDetails & {
  /** Prevents the popup from unmounting until the `unmount` action is called. */
  preventUnmountOnClose: () => void
}
export type MentionInputRootInsertEventDetails = MentionInputInsertEventDetails
export type MentionInputRootHighlightEventDetails = ComboboxHighlightEventDetails
export interface MentionInputRootActions extends MentionInputActions {}

export interface MentionInputRootProps<ItemValue = any> {
  children?: Snippet<[{ payload: unknown }]> | undefined
  /** The text of the field. Use when controlled. */
  value?: string | undefined
  /** The text of the field when it's initially rendered. */
  defaultValue?: string | undefined
  /** Event handler called when the text of the field changes. */
  onValueChange?:
    | ((value: string, eventDetails: MentionInputRootChangeEventDetails) => void)
    | undefined
  /**
   * The characters that start a query: one character, or a list of characters or of
   * `{ char, allowSpaces, startOfLine }`.
   */
  trigger?: string | readonly (string | MentionInputTrigger)[] | undefined
  /**
   * The text inserted after an item's text, left out when whitespace already follows the caret.
   */
  insertSuffix?: string | undefined
  /** Converts an item to the text that replaces the trigger and the query. */
  itemToInsertText?: ((itemValue: ItemValue, trigger: string) => string) | undefined
  /** Converts an item to the string it is filtered and inserted by. */
  itemToStringValue?: ((itemValue: ItemValue) => string) | undefined
  /** The items to be displayed in the list: a flat array of items or an array of groups. */
  items?: readonly ItemValue[] | undefined
  /** Filtered items to display in the list, used instead of filtering `items` by the query. */
  filteredItems?: readonly ItemValue[] | undefined
  /** Filter function used to match items against the query. `null` shows the items as given. */
  filter?: any
  /** The maximum number of items to display in the list. */
  limit?: number | undefined
  /** The locale used by the default filter. */
  locale?: Intl.LocalesArgument | undefined
  /** Event handler called when the query the caret is in changes, or ends (`null`). */
  onQueryChange?:
    | ((query: MentionInputQuery | null, eventDetails: MentionInputRootChangeEventDetails) => void)
    | undefined
  /** Event handler called before an item is inserted. `eventDetails.cancel()` inserts nothing. */
  onItemInsert?:
    | ((itemValue: ItemValue, eventDetails: MentionInputRootInsertEventDetails) => void)
    | undefined
  /** Event handler called when the popup is opened or closed. */
  onOpenChange?:
    | ((open: boolean, eventDetails: MentionInputRootOpenChangeEventDetails) => void)
    | undefined
  /** Event handler called after any animations complete when the popup is opened or closed. */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /** Callback fired when an item is highlighted or unhighlighted. */
  onItemHighlighted?:
    | ((
        highlightedValue: ItemValue | undefined,
        eventDetails: MentionInputRootHighlightEventDetails,
      ) => void)
    | undefined
  /** Whether the first enabled item is highlighted when the popup opens and the list changes. */
  autoHighlight?: boolean | undefined
  /** Whether the highlighted item should be preserved when the pointer leaves the list. */
  keepHighlight?: boolean | undefined
  /** Whether moving the pointer over items should highlight them. */
  highlightItemOnHover?: boolean | undefined
  /** Whether to loop keyboard focus back to the first item at the end of the list. */
  loopFocus?: boolean | undefined
  /** Whether the items are arranged in a grid. */
  grid?: boolean | undefined
  /** Whether the items are being externally virtualized. */
  virtualized?: boolean | undefined
  /** Whether the component should ignore user interaction. */
  disabled?: boolean | undefined
  /** Whether the user should be unable to change the text. */
  readOnly?: boolean | undefined
  /** Whether the field must be filled before the owning form is submitted. */
  required?: boolean | undefined
  /** Identifies the field when a form is submitted. */
  name?: string | undefined
  /** Identifies the form that owns the field. */
  form?: string | undefined
  /** The id of the field. */
  id?: string | undefined
  /** A ref to the field element. */
  inputRef?:
    | { current: HTMLTextAreaElement | HTMLInputElement | null }
    | ((element: HTMLTextAreaElement | HTMLInputElement | null) => void)
    | undefined
  /** The texts of the status region, merged over the English defaults. */
  labels?: Partial<MentionInputLabels> | undefined
  /** Receives `{ close, unmount, insertTrigger }` to control the mention input imperatively. */
  actionsRef?: { current: MentionInputRootActions | null } | undefined
}

/** A part's props with the Root state added to the state its functions receive. */
export type MentionInputPartProps<Props, State> = Omit<Props, 'class' | 'style' | 'render'> & {
  render?: RenderSnippet<State & MentionInputRootState> | undefined
  class?: ClassValue | ((state: State & MentionInputRootState) => ClassValue)
  style?:
    | string
    | Record<string, unknown>
    | ((state: State & MentionInputRootState) => string | Record<string, unknown>)
  ref?: HTMLElement | null
}

export interface MentionInputInputState extends FieldRootState, MentionInputRootState {
  /** Indicates which side the popup is positioned relative to its anchor. */
  popupSide: string | null
  /** Present when the filtered list is empty. */
  listEmpty: boolean
}

export interface MentionInputInputProps extends PartProps<MentionInputInputState> {
  id?: string | undefined
  /** Whether the component should ignore user interaction. */
  disabled?: boolean | undefined
}

export type MentionInputPortalState = {}
export type MentionInputPortalProps = MentionInputPartProps<
  ComboboxPortalProps,
  MentionInputPortalState
>

export type MentionInputPositionerState = ComboboxPositionerState
export type MentionInputPositionerProps = MentionInputPartProps<
  ComboboxPositionerProps,
  MentionInputPositionerState
>

export type MentionInputPopupState = ComboboxPopupState
export type MentionInputPopupProps = MentionInputPartProps<
  ComboboxPopupProps,
  MentionInputPopupState
>

export type MentionInputArrowState = ComboboxArrowState
export type MentionInputArrowProps = MentionInputPartProps<
  ComboboxArrowProps,
  MentionInputArrowState
>

export type MentionInputListState = ComboboxListState
export type MentionInputListProps = MentionInputPartProps<ComboboxListProps, MentionInputListState>

export type MentionInputItemState = ComboboxItemState
export type MentionInputItemProps = MentionInputPartProps<ComboboxItemProps, MentionInputItemState>

export type MentionInputEmptyState = {}
export type MentionInputEmptyProps = MentionInputPartProps<
  ComboboxEmptyProps,
  MentionInputEmptyState
>

export type MentionInputGroupState = {}
export type MentionInputGroupProps = MentionInputPartProps<
  ComboboxGroupProps,
  MentionInputGroupState
>

export type MentionInputGroupLabelState = {}
export type MentionInputGroupLabelProps = MentionInputPartProps<
  ComboboxGroupLabelProps,
  MentionInputGroupLabelState
>

export type MentionInputRowState = {}
export type MentionInputRowProps = MentionInputPartProps<ComboboxRowProps, MentionInputRowState>

export type MentionInputSeparatorState = ListboxSeparatorState
export type MentionInputSeparatorProps = MentionInputPartProps<
  ListboxSeparatorProps,
  MentionInputSeparatorState
>
