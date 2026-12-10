import type {
  ActionDetails,
  TabActivationDirection,
  TabMetadata,
  TabsActionState,
  TabsChangeEventDetails,
  TabsChangeEventReason,
  TabsOrientation,
  TabsState,
  TabValue,
} from '@hamur/ui-core'
import type { TransitionStatus } from '../internals/internals.svelte'
import type { PartProps } from '../internals/primitive.svelte'

export type TabsRootOrientation = TabsOrientation
export type TabsRootState = TabsState & TabsActionState
export type TabsRootChangeEventReason = TabsChangeEventReason
export type TabsRootChangeEventDetails = TabsChangeEventDetails
export type { TabActivationDirection, TabValue }

export interface TabsRootProps extends PartProps<TabsRootState> {
  /**
   * The value of the currently active `Tab`. Use when the component is controlled.
   * When the value is `null`, no Tab will be active.
   */
  value?: TabValue | undefined
  /**
   * The default value. Use when the component is not controlled.
   * When the value is `null`, no Tab will be active.
   * @default 0
   */
  defaultValue?: TabValue | undefined
  /**
   * The component orientation (layout flow direction).
   * @default 'horizontal'
   */
  orientation?: TabsRootOrientation | undefined
  /**
   * Callback invoked when new value is being set.
   *
   * The event `reason` is `'none'` for user-initiated changes, such as a click
   * or keyboard navigation; `'initial'` for the first automatic selection or
   * fallback in uncontrolled roots when `defaultValue` is omitted or
   * `undefined`, including when the implicit initial value is disabled or
   * missing; `'disabled'` for automatic fallback when the selected tab becomes
   * disabled in uncontrolled roots; or `'missing'` for automatic fallback when
   * the selected tab is removed, or when an explicit `defaultValue` never
   * matches a mounted tab in uncontrolled roots.
   *
   * For automatic changes, the selected value can be `null` when no enabled Tab
   * is available as a fallback.
   *
   * Automatic changes cannot be canceled; calling `eventDetails.cancel()` for
   * `'initial'`, `'disabled'`, or `'missing'` has no effect.
   */
  onValueChange?: ((value: TabValue, eventDetails: TabsRootChangeEventDetails) => void) | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. It runs for a change the user makes, not for an automatic fallback. While its
   * promise is pending, the tabs show the new value and their parts have `data-pending`; when it
   * rejects, the tabs show the last confirmed value again.
   */
  valueChangeAction?:
    | ((value: TabValue, eventDetails: ActionDetails<TabsRootChangeEventDetails>) => unknown)
    | undefined
  /** Called with the reason when `valueChangeAction` fails. Without it, the error is reported with `reportError`. */
  onActionError?: ((error: unknown, eventDetails: TabsRootChangeEventDetails) => void) | undefined
}

export interface TabsListState extends TabsRootState {}

export interface TabsListProps extends PartProps<TabsListState> {
  /**
   * Whether to automatically change the active tab on arrow key focus.
   * Otherwise, tabs will be activated using <kbd>Enter</kbd> or <kbd>Space</kbd> key press.
   * @default false
   */
  activateOnFocus?: boolean | undefined
  /**
   * Whether to loop keyboard focus back to the first item
   * when the end of the list is reached while using the arrow keys.
   * @default true
   */
  loopFocus?: boolean | undefined
}

export type TabsTabValue = TabValue
export type TabsTabActivationDirection = TabActivationDirection
export type TabsTabMetadata = TabMetadata

export interface TabsTabPosition {
  left: number
  right: number
  top: number
  bottom: number
}

export interface TabsTabSize {
  width: number
  height: number
}

export interface TabsTabState {
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether the component is active. */
  active: boolean
  /** The component orientation. */
  orientation: TabsRootOrientation
  /** The direction used for tab activation. */
  tabActivationDirection: TabsTabActivationDirection
  /** Whether a `valueChangeAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last `valueChangeAction` run failed, until the next change starts. */
  actionError: unknown
}

export interface TabsTabProps extends PartProps<TabsTabState> {
  /** The value of the Tab. */
  value: TabsTabValue
  /**
   * Whether the Tab is disabled.
   *
   * If a first Tab on a `<Tabs.List>` is disabled, it won't initially be selected.
   * Instead, the next enabled Tab will be selected.
   * However, it does not work like this during server-side rendering, as it is not known
   * during pre-rendering which Tabs are disabled.
   * To work around it, ensure that `defaultValue` or `value` on `<Tabs.Root>` is set to an enabled Tab's value.
   */
  disabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface TabsPanelMetadata {
  id?: string | undefined
  value: TabsTabValue
}

export interface TabsPanelState extends TabsRootState {
  /** Whether the component is hidden. */
  hidden: boolean
  /** The transition status of the component. */
  transitionStatus: TransitionStatus
}

export interface TabsPanelProps extends PartProps<TabsPanelState> {
  /**
   * The value of the TabPanel. It will be shown when the Tab with the corresponding value is active.
   */
  value: TabsTabValue
  /**
   * Whether to keep the HTML element in the DOM while the panel is hidden.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export interface TabsIndicatorState extends TabsRootState {
  /** The active tab position. */
  activeTabPosition: TabsTabPosition | null
  /** The active tab size. */
  activeTabSize: TabsTabSize | null
}

export interface TabsIndicatorProps extends PartProps<TabsIndicatorState> {
  /**
   * Whether to render itself before hydration.
   * This minimizes the time that the indicator isn't visible after server-side rendering.
   * @default false
   */
  renderBeforeHydration?: boolean | undefined
}
