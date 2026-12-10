'use client'
import * as React from 'react'
import { tabsIndicatorPrehydrationScript } from '@hamur/ui-dom'
import { PrehydrationScript } from '../../internals/PrehydrationScript'
import { usePart } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import type { TabsRoot, TabsRootState } from '../root/TabsRoot'
import { useTabsListInstance } from '../root/TabsRoot'
import type { TabsTab } from '../tab/TabsTab'

/**
 * A visual indicator that can be styled to match the position of the currently active tab.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Tabs](https://base-ui.com/react/components/tabs)
 */
export function TabsIndicator(componentProps: TabsIndicator.Props) {
  const instance = useTabsListInstance()
  // The server can't measure the tab: the client's first render writes the position.
  const element = usePart(
    instance,
    'indicator',
    { ...componentProps, suppressHydrationWarning: true },
    'span',
  )
  if (!element) {
    return null
  }
  return (
    <React.Fragment>
      {element}
      {componentProps.renderBeforeHydration && (
        <PrehydrationScript script={tabsIndicatorPrehydrationScript} />
      )}
    </React.Fragment>
  )
}

export interface TabsIndicatorState extends TabsRootState {
  /**
   * The active tab position.
   */
  activeTabPosition: TabsTab.Position | null
  /**
   * The active tab size.
   */
  activeTabSize: TabsTab.Size | null
  /**
   * The component orientation.
   */
  orientation: TabsRoot.Orientation
}

export interface TabsIndicatorProps extends BaseUIComponentProps<'span', TabsIndicatorState> {
  /**
   * Whether to render itself before React hydrates.
   * This minimizes the time that the indicator isn't visible after server-side rendering.
   * @default false
   */
  renderBeforeHydration?: boolean | undefined
}

export namespace TabsIndicator {
  export type State = TabsIndicatorState
  export type Props = TabsIndicatorProps
}
