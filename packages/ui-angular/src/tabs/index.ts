import type {
  TabActivationDirection,
  TabMetadata,
  TabValue,
  TabsChangeEventDetails,
  TabsChangeEventReason,
} from '@hamur/ui-core'
import { Tabs, TabsIndicator, TabsList, TabsPanel, TabsRoot, TabsTab } from './parts'

export { TabsRoot, TabsList, TabsTab, TabsIndicator, TabsPanel }
export type { TabActivationDirection, TabMetadata, TabsChangeEventDetails, TabsChangeEventReason }
export type {
  TabsIndicatorState,
  TabsListState,
  TabsPanelState,
  TabsRootState,
  TabsTabState,
} from './parts'
export { injectTabsListContext, injectTabsRootContext } from './context'
export type { TabsListContextValue, TabsRootContextValue } from './context'

export type TabsTabValue = TabValue

export interface TabsRootValueChangeEvent {
  value: TabValue
  details: TabsChangeEventDetails
}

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

/** Every Tabs part, for a component's `imports`. */
export { Tabs }
