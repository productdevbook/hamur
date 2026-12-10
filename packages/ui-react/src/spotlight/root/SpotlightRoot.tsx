'use client'
import type * as React from 'react'
import type { REASONS } from '@hamur/ui-core'
import { spotlightPrimitive, spotlightTags } from '@hamur/ui-dom/spotlight'
import type { SpotlightHandle } from '@hamur/ui-dom/spotlight'
import { popupParts } from '../../internals/primitive-popup'
import type {
  BaseUIChangeEventDetails,
  PayloadChildRenderFunction,
} from '../../internals/primitive-popup'
import type { AutocompleteRoot } from '../../autocomplete/root/AutocompleteRoot'
import type { Group } from '../../internals/resolveValueLabel'

/**
 * Groups all parts of the spotlight: a command palette, a modal dialog holding a search input
 * and an inline list of commands.
 * Doesn't render its own HTML element.
 */
export const SpotlightRoot = popupParts(spotlightPrimitive, spotlightTags, 'Spotlight')
  .Root as unknown as <ItemValue = any, Payload = unknown>(
  props: SpotlightRoot.Props<ItemValue, Payload>,
) => React.JSX.Element

export interface SpotlightRootState {}

export interface SpotlightRootProps<ItemValue = any, Payload = unknown> {
  /**
   * Whether the spotlight is currently open.
   */
  open?: boolean | undefined
  /**
   * Whether the spotlight is initially open.
   *
   * To render a controlled spotlight, use the `open` prop instead.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /**
   * Event handler called when the spotlight is opened or closed.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: SpotlightRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called after any animations complete when the spotlight is opened or closed.
   */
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
  actionsRef?: React.RefObject<SpotlightRoot.Actions | null> | undefined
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
  items?: readonly ItemValue[] | readonly Group<ItemValue>[] | undefined
  /**
   * Filtered commands to display in the list.
   * When provided, the list uses these items instead of filtering the `items` prop internally.
   * When `items` is also provided, this array must preserve its flat or grouped structure.
   * Nullish entries are not supported, as in `items`.
   */
  filteredItems?: readonly ItemValue[] | readonly Group<ItemValue>[] | undefined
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
  /**
   * Event handler called when the query changes.
   */
  onValueChange?:
    | ((value: string, eventDetails: AutocompleteRoot.ChangeEventDetails) => void)
    | undefined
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
    | ((
        highlightedValue: ItemValue | undefined,
        eventDetails: AutocompleteRoot.HighlightEventDetails,
      ) => void)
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
   * This can be a regular React node or a render function that receives the `payload` of the active trigger.
   */
  children?: React.ReactNode | PayloadChildRenderFunction<Payload>
}

export interface SpotlightRootActions {
  unmount: () => void
  close: () => void
}

export type SpotlightRootChangeEventReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.outsidePress
  | typeof REASONS.escapeKey
  | typeof REASONS.closePress
  | typeof REASONS.focusOut
  | typeof REASONS.itemPress
  | typeof REASONS.keyboard
  | typeof REASONS.imperativeAction
  | typeof REASONS.none

export type SpotlightRootChangeEventDetails =
  BaseUIChangeEventDetails<SpotlightRoot.ChangeEventReason> & {
    /** Prevents the popup from unmounting until the `unmount` action is called. */
    preventUnmountOnClose: () => void
  }

export namespace SpotlightRoot {
  export type State = SpotlightRootState
  export type Props<ItemValue = any, Payload = unknown> = SpotlightRootProps<ItemValue, Payload>
  export type Actions = SpotlightRootActions
  export type ChangeEventReason = SpotlightRootChangeEventReason
  export type ChangeEventDetails = SpotlightRootChangeEventDetails
}
