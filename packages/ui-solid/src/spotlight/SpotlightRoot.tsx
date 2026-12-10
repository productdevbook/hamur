import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { spotlightPrimitive, spotlightTags } from '@hamur/ui-dom/spotlight'
import type { SpotlightHandle } from '@hamur/ui-dom/spotlight'
import type { ComboboxChangeEventDetails, ComboboxHighlightEventDetails } from '../combobox/store'
import type { DialogChangeEventDetails } from '../dialog/context'
import { popupParts } from '../internals/primitive-popup'

export const parts = popupParts(spotlightPrimitive, spotlightTags, 'Spotlight')

export interface SpotlightRootActions {
  unmount: () => void
  close: () => void
}

export type SpotlightChangeEventDetails = DialogChangeEventDetails

export interface SpotlightGroupItems<ItemValue = any> {
  value: unknown
  items: readonly ItemValue[]
}

export interface SpotlightRootProps<ItemValue = any, Payload = unknown> {
  /** Whether the spotlight is currently open. */
  open?: boolean | undefined
  /**
   * Whether the spotlight is initially open.
   *
   * To render a controlled spotlight, use the `open` prop instead.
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
   * Whether it leaves the DOM is decided by `keepMounted` on the portal.
   * - `close`: Closes the spotlight imperatively when called.
   */
  actionsRef?: { current: SpotlightRootActions | null } | undefined
  /**
   * A handle to associate the spotlight with a trigger.
   * If specified, allows external triggers to control the spotlight's open state.
   * Can be created with the Spotlight.createHandle() method.
   */
  handle?: SpotlightHandle<Payload> | undefined
  /**
   * ID of the trigger that the spotlight is associated with.
   * This is useful in conjunction with the `open` prop to create a controlled spotlight.
   * There's no need to specify this prop when the spotlight is uncontrolled (that is, when the `open` prop is not set).
   */
  triggerId?: string | null | undefined
  /**
   * ID of the trigger that the spotlight is associated with.
   * This is useful in conjunction with the `defaultOpen` prop to create an initially open spotlight.
   */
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
  items?: readonly ItemValue[] | readonly SpotlightGroupItems<ItemValue>[] | undefined
  /**
   * Filtered commands to display in the list.
   * When provided, the list uses these items instead of filtering the `items` prop internally.
   * When `items` is also provided, this array must preserve its flat or grouped structure.
   * Nullish entries are not supported, as in `items`.
   */
  filteredItems?: readonly ItemValue[] | readonly SpotlightGroupItems<ItemValue>[] | undefined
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
  /**
   * The locale to use for string comparison.
   * Defaults to the user's runtime locale.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * The query typed in the input. Use when controlled.
   * It is set to an empty string each time the spotlight opens.
   */
  value?: string | undefined
  /**
   * The uncontrolled query when the spotlight is initially rendered.
   *
   * To render a controlled query, use the `value` prop instead.
   */
  defaultValue?: string | undefined
  /** Event handler called when the query changes. */
  onValueChange?: ((value: string, details: ComboboxChangeEventDetails) => void) | undefined
  /**
   * When the item values are objects, this function converts the object value to a string
   * representation for filtering.
   * If the shape of the object is `{ value, label }`, the label will be used automatically without needing to specify this prop.
   */
  itemToStringValue?: ((itemValue: ItemValue) => string) | undefined
  /**
   * Callback fired when an item is highlighted or unhighlighted.
   * Receives the highlighted item value (or `undefined` if no item is highlighted) and event details with a `reason` property describing why the highlight changed.
   */
  onItemHighlighted?:
    | ((highlightedValue: ItemValue | undefined, details: ComboboxHighlightEventDetails) => void)
    | undefined
  /**
   * Whether moving the pointer over items should highlight them.
   * Disabling this prop allows CSS `:hover` to be differentiated from the `:focus` (`data-highlighted`) state.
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
  /**
   * The content of the spotlight.
   * This can be nodes or a function that receives the `payload` of the active trigger.
   */
  children?: JSX.Element | ((arg: { payload: Payload | undefined }) => JSX.Element)
}

/**
 * Groups all parts of the spotlight: a command palette, a modal dialog holding a search input
 * and an inline list of commands.
 * Doesn't render its own HTML element.
 */
export function SpotlightRoot<ItemValue = any, Payload = unknown>(
  props: SpotlightRootProps<ItemValue, Payload>,
): JSX.Element {
  return createComponent(parts.Root, props as never)
}
