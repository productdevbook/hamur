'use client'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import type { TabsRoot } from '../root/TabsRoot'
import { useTabsItem, useTabsListInstance } from '../root/TabsRoot'

/**
 * An individual interactive tab button that toggles the corresponding panel.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Tabs](https://base-ui.com/react/components/tabs)
 */
export function TabsTab(componentProps: TabsTab.Props) {
  return useTabsItem(useTabsListInstance(), 'tab', componentProps, 'button')
}

export type TabsTabValue = any | null

export type TabsTabActivationDirection = 'left' | 'right' | 'up' | 'down' | 'none'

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

export interface TabsTabMetadata {
  disabled: boolean
  id: string | undefined
  value: TabsTab.Value | undefined
}

export interface TabsTabState {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the component is active.
   */
  active: boolean
  /**
   * The component orientation.
   */
  orientation: TabsRoot.Orientation
  /**
   * The direction used for tab activation.
   */
  tabActivationDirection: TabsTab.ActivationDirection
  /**
   * Whether a `valueChangeAction` run is pending or waiting.
   */
  pending: boolean
  /**
   * The reason the last `valueChangeAction` run failed, until the next change starts.
   */
  actionError: unknown
}

export interface TabsTabProps
  extends NativeButtonProps, BaseUIComponentProps<'button', TabsTabState> {
  /**
   * The value of the Tab.
   */
  value: TabsTab.Value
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
}

export namespace TabsTab {
  export type Value = TabsTabValue
  export type ActivationDirection = TabsTabActivationDirection
  export type Position = TabsTabPosition
  export type Size = TabsTabSize
  export type Metadata = TabsTabMetadata
  export type State = TabsTabState
  export type Props = TabsTabProps
}
