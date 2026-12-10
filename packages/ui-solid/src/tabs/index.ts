export * as Tabs from './index.parts'

export type {
  TabsRootChangeEventDetails,
  TabsRootChangeEventReason,
  TabsRootOrientation,
  TabsRootProps,
  TabsRootState,
} from './TabsRoot'
export type { TabsListProps, TabsListState } from './TabsList'
export type {
  TabsTabActivationDirection,
  TabsTabMetadata,
  TabsTabPosition,
  TabsTabProps,
  TabsTabSize,
  TabsTabState,
  TabsTabValue,
} from './TabsTab'
export type { TabsIndicatorProps, TabsIndicatorState } from './TabsIndicator'
export type { TabsPanelMetadata, TabsPanelProps, TabsPanelState } from './TabsPanel'

const activationDirection = {
  /** Indicates the direction of the activation (based on the previous active tab). */
  activationDirection: 'data-activation-direction',
  /** Indicates the orientation of the tabs. */
  orientation: 'data-orientation',
} as const

export const TabsRootDataAttributes = activationDirection
export const TabsListDataAttributes = activationDirection
export const TabsTabDataAttributes = {
  ...activationDirection,
  /** Present when the tab is disabled. */
  disabled: 'data-disabled',
  /** Present when the tab is active. */
  active: 'data-active',
} as const
export const TabsPanelDataAttributes = {
  /** Indicates the index of the tab panel. */
  index: 'data-index',
  ...activationDirection,
  /** Present when the panel is hidden. */
  hidden: 'data-hidden',
  /** Present when the panel begins animating in. */
  startingStyle: 'data-starting-style',
  /** Present when the panel is animating out. */
  endingStyle: 'data-ending-style',
} as const
export const TabsIndicatorDataAttributes = activationDirection
export const TabsIndicatorCssVariables = {
  /** Indicates the distance on the left side from the parent's container if the tab is active. */
  activeTabLeft: '--active-tab-left',
  /** Indicates the distance on the right side from the parent's container if the tab is active. */
  activeTabRight: '--active-tab-right',
  /** Indicates the distance on the top side from the parent's container if the tab is active. */
  activeTabTop: '--active-tab-top',
  /** Indicates the distance on the bottom side from the parent's container if the tab is active. */
  activeTabBottom: '--active-tab-bottom',
  /** Indicates the width of the tab if it is active. */
  activeTabWidth: '--active-tab-width',
  /** Indicates the height of the tab if it is active. */
  activeTabHeight: '--active-tab-height',
} as const
