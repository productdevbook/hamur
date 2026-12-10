import type { Snippet } from 'svelte'
import type { SpotlightHandle } from '@hamur/ui-dom/spotlight'
import type { PartProps } from '../internals/primitive.svelte'
import type {
  ComboboxChangeEventDetails,
  ComboboxCollectionProps,
  ComboboxEmptyProps,
  ComboboxGroupLabelProps,
  ComboboxGroupProps,
  ComboboxHighlightEventDetails,
  ComboboxInputProps,
  ComboboxInputState,
  ComboboxListProps,
  ComboboxListState,
  ComboboxSeparatorProps,
  ComboboxSeparatorState,
} from '../combobox/types'
import type {
  DialogBackdropProps,
  DialogBackdropState,
  DialogChangeEventDetails,
  DialogCloseProps,
  DialogDescriptionProps,
  DialogPopupProps,
  DialogPopupState,
  DialogPortalProps,
  DialogRootActions,
  DialogTitleProps,
  DialogTriggerProps,
  DialogTriggerState,
  DialogViewportProps,
} from '../dialog/types'

export type SpotlightChangeEventDetails = DialogChangeEventDetails
export type SpotlightRootActions = DialogRootActions

export interface SpotlightRootProps<ItemValue = any, Payload = unknown> {
  /** Whether the spotlight is currently open. Controlled: pair with `onOpenChange`. */
  open?: boolean | undefined
  /**
   * Whether the spotlight is initially open.
   * To render a controlled spotlight, use `open`.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /** Event handler called when the spotlight is opened or closed. */
  onOpenChange?: ((open: boolean, details: SpotlightChangeEventDetails) => void) | undefined
  /** Event handler called after any animations complete when the spotlight is opened or closed. */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * Determines if the spotlight enters a modal state when open.
   * - `true`: user interaction is limited to just the spotlight: focus is trapped, document page scroll is locked, and pointer interactions on outside elements are disabled.
   * - `false`: user interaction with the rest of the document is allowed.
   * - `'trap-focus'`: focus is trapped inside the spotlight, but document page scroll is not locked and pointer interactions outside of it remain enabled.
   * @default true
   */
  modal?: boolean | 'trap-focus' | undefined
  /**
   * Whether to prevent the spotlight from closing on outside presses.
   * For non-modal spotlights, this also prevents the spotlight from closing when focus moves outside of it.
   * @default false
   */
  disablePointerDismissal?: boolean | undefined
  /**
   * A ref to imperative actions.
   * - `unmount`: Ends the closing phase of the spotlight after an externally controlled closing animation finishes.
   * Call `preventUnmountOnClose()` in `onOpenChange` first, otherwise the spotlight completes closing on its own.
   * - `close`: Closes the spotlight imperatively when called.
   */
  actionsRef?: { current: SpotlightRootActions | null } | undefined
  /**
   * A handle to associate the spotlight with a trigger.
   * If specified, allows external triggers to control the spotlight's open state.
   * Can be created with `Spotlight.createHandle()`.
   */
  handle?: SpotlightHandle<Payload> | undefined
  /** ID of the trigger that the spotlight is associated with. Controlled. */
  triggerId?: string | null | undefined
  /** ID of the trigger that the spotlight is associated with initially. */
  defaultTriggerId?: string | null | undefined
  /**
   * A hotkey that opens the spotlight, and closes it while open, such as `'Mod+K'`.
   * Each rendered `Spotlight.Trigger` gets its `aria-keyshortcuts`, and the browser's own action
   * for the keys is prevented.
   */
  hotkey?: string | undefined
  /**
   * The commands to be displayed in the list.
   * Can be either a flat array of items or an array of groups with items.
   * Nullish entries are not supported: remove them from the data before passing it.
   */
  items?:
    | readonly ItemValue[]
    | readonly { value: unknown; items: readonly ItemValue[] }[]
    | undefined
  /**
   * Filtered commands to display in the list.
   * When provided, the list uses these items instead of filtering the `items` prop internally.
   * When `items` is also provided, this array must preserve its flat or grouped structure.
   */
  filteredItems?:
    | readonly ItemValue[]
    | readonly { value: unknown; items: readonly ItemValue[] }[]
    | undefined
  /**
   * Filter function used to match items against the query.
   * Pass `null` to show every item unfiltered.
   */
  filter?:
    | null
    | ((item: ItemValue, query: string, itemToString?: (item: ItemValue) => string) => boolean)
    | undefined
  /**
   * The maximum number of items to display in the list.
   * @default -1
   */
  limit?: number | undefined
  /** The locale to use for string comparison. Defaults to the user's runtime locale. */
  locale?: Intl.LocalesArgument | undefined
  /**
   * The query typed in the input. Use when controlled.
   * It is set to an empty string each time the spotlight opens.
   */
  value?: string | undefined
  /**
   * The uncontrolled query when the spotlight is initially rendered.
   * To render a controlled query, use `value`.
   */
  defaultValue?: string | undefined
  /** Event handler called when the query changes. */
  onValueChange?: ((value: string, details: ComboboxChangeEventDetails) => void) | undefined
  /**
   * When the item values are objects, this function converts the object value to a string
   * representation for filtering.
   */
  itemToStringValue?: ((item: ItemValue) => string) | undefined
  /**
   * Callback fired when an item is highlighted or unhighlighted.
   * Receives the highlighted item value (or `undefined` if no item is highlighted).
   */
  onItemHighlighted?:
    | ((value: ItemValue | undefined, details: ComboboxHighlightEventDetails) => void)
    | undefined
  /**
   * Whether moving the pointer over items should highlight them.
   * @default true
   */
  highlightItemOnHover?: boolean | undefined
  /**
   * Whether to loop keyboard focus back to the input when the end of the list is reached while using the arrow keys.
   * @default true
   */
  loopFocus?: boolean | undefined
  /**
   * Whether the items are being externally virtualized.
   * @default false
   */
  virtualized?: boolean | undefined
  /** The content of the spotlight. Receives the `payload` of the active trigger. */
  children?: Snippet<[{ payload: Payload | undefined }]> | undefined
}

export type SpotlightTriggerState = DialogTriggerState

export interface SpotlightTriggerProps extends Omit<DialogTriggerProps, 'handle'> {
  /** A handle to associate the trigger with a spotlight. */
  handle?: SpotlightHandle<any> | undefined
}

export interface SpotlightPortalProps extends DialogPortalProps {}

export type SpotlightBackdropState = DialogBackdropState
export interface SpotlightBackdropProps extends DialogBackdropProps {}

export type SpotlightViewportState = DialogPopupState
export interface SpotlightViewportProps extends DialogViewportProps {}

export type SpotlightPopupState = DialogPopupState

export interface SpotlightPopupProps extends Omit<DialogPopupProps, 'initialFocus'> {
  /**
   * Determines the element to focus when the spotlight is opened.
   * By default, focus moves to `Spotlight.Input`, whichever way the spotlight was opened.
   *
   * - `false`: Do not move focus.
   * - `true`: Move focus to the input.
   * - `{ current }`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).
   *   Return an element to focus, `true` or `null` to focus the input, or `false`/`undefined` to do nothing.
   */
  initialFocus?: DialogPopupProps['initialFocus']
}

export interface SpotlightTitleProps extends DialogTitleProps {}
export interface SpotlightDescriptionProps extends DialogDescriptionProps {}
export interface SpotlightCloseProps extends DialogCloseProps {}

export type SpotlightInputState = ComboboxInputState
export interface SpotlightInputProps extends ComboboxInputProps {}
export type SpotlightListState = ComboboxListState
export interface SpotlightListProps extends ComboboxListProps {}
export interface SpotlightGroupProps extends ComboboxGroupProps {}
export interface SpotlightGroupLabelProps extends ComboboxGroupLabelProps {}
export interface SpotlightCollectionProps extends ComboboxCollectionProps {}
export interface SpotlightEmptyProps extends ComboboxEmptyProps {}
export type SpotlightSeparatorState = ComboboxSeparatorState
export interface SpotlightSeparatorProps extends ComboboxSeparatorProps {}

export interface SpotlightItemState {
  /** Whether the item should ignore user interaction. */
  disabled: boolean
  /** Whether the item is highlighted. */
  highlighted: boolean
}

export interface SpotlightItemProps extends PartProps<SpotlightItemState> {
  /** A unique value that identifies this item. */
  value?: any
  /** The index of the item in the list. Improves performance when specified. */
  index?: number | undefined
  /** Whether the component should ignore user interaction. */
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
  /**
   * Whether pressing the item closes the spotlight, with the reason `'item-press'`.
   * @default true
   */
  closeOnClick?: boolean | undefined
}

export interface SpotlightStatusState {
  /** The number of commands that match the query. */
  count: number
  /** Whether the query has settled, so the children are rendered. */
  settled: boolean
}

export interface SpotlightStatusProps extends PartProps<SpotlightStatusState> {
  /**
   * How long the query must stay unchanged before the children are rendered, in milliseconds.
   * @default 1000
   */
  delay?: number | undefined
}
