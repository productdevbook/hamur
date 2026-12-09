import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import type { TransitionStatus } from '../internals/transition'
import { useTabsInstance, useTabsItem } from './TabsRoot'
import type { TabsRootState } from './TabsRoot'
import type { TabsTabValue } from './TabsTab'

/**
 * A panel displayed when the corresponding tab is active.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tabs](https://base-ui.com/react/components/tabs)
 */
export function TabsPanel(props: TabsPanelProps): JSX.Element {
  return useTabsItem(useTabsInstance(), 'panel', props, 'div')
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

export interface TabsPanelProps
  extends
    PartProps<TabsPanelState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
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

export namespace TabsPanel {
  export type Metadata = TabsPanelMetadata
  export type State = TabsPanelState
  export type Props = TabsPanelProps
}
