'use client'
import type { TransitionStatus } from '../../internals/useTransitionStatus'
import type { BaseUIComponentProps } from '../../internals/types'
import type { TabsRootState } from '../root/TabsRoot'
import { useTabsInstance, useTabsItem } from '../root/TabsRoot'
import type { TabsTab } from '../tab/TabsTab'

/**
 * A panel displayed when the corresponding tab is active.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tabs](https://base-ui.com/react/components/tabs)
 */
export function TabsPanel(componentProps: TabsPanel.Props) {
  return useTabsItem(useTabsInstance(), 'panel', componentProps, 'div')
}

export interface TabsPanelMetadata {
  id?: string | undefined
  value: TabsTab.Value
}

export interface TabsPanelState extends TabsRootState {
  /**
   * Whether the component is hidden.
   */
  hidden: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface TabsPanelProps extends BaseUIComponentProps<'div', TabsPanelState> {
  /**
   * The value of the TabPanel. It will be shown when the Tab with the corresponding value is active.
   */
  value: TabsTab.Value
  /**
   * Whether to keep the HTML element in the DOM while the panel is hidden.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace TabsPanel {
  export type Metadata = TabsPanelMetadata
  export type State = TabsPanelState
  export type Props = TabsPanelProps
}
