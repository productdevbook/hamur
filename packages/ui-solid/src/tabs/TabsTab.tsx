import type { JSX } from '@solidjs/web'
import type { TabActivationDirection, TabMetadata, TabValue } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { useTabsItem, useTabsListInstance } from './TabsRoot'
import type { TabsRootOrientation } from './TabsRoot'

/**
 * An individual interactive tab button that toggles the corresponding panel.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Tabs](https://base-ui.com/react/components/tabs)
 */
export function TabsTab(props: TabsTabProps): JSX.Element {
  return useTabsItem(useTabsListInstance(), 'tab', props, 'button')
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

export interface TabsTabProps
  extends
    PartProps<TabsTabState>,
    Omit<
      JSX.ButtonHTMLAttributes<HTMLButtonElement>,
      'class' | 'style' | 'ref' | 'children' | 'value'
    > {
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

export namespace TabsTab {
  export type Metadata = TabsTabMetadata
  export type Value = TabsTabValue
  export type ActivationDirection = TabsTabActivationDirection
  export type Position = TabsTabPosition
  export type Size = TabsTabSize
  export type State = TabsTabState
  export type Props = TabsTabProps
}
