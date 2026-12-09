import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { rovingCompositeRoot } from '@hamur/ui-dom/roving-focus'
import type { TabsApi } from '@hamur/ui-dom/tabs'
import type { PartProps } from '../internals/Element'
import { CompositeRootContextProvider } from '../internals/composite'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { TabsListContextProvider } from './context'
import { useTabsInstance } from './TabsRoot'
import type { TabsRootState } from './TabsRoot'

/**
 * Groups the individual tab buttons.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tabs](https://base-ui.com/react/components/tabs)
 */
export function TabsList(props: TabsListProps): JSX.Element {
  const instance = useTabsInstance()
  const composite = rovingCompositeRoot((instance.api as TabsApi).roving, 0)
  return createComponent(TabsListContextProvider, {
    value: {},
    get children() {
      return createComponent(CompositeRootContextProvider, {
        value: composite,
        get children() {
          return usePart(instance, 'list', props as UsePartProps, 'div')
        },
      })
    },
  })
}

export interface TabsListState extends TabsRootState {}

export interface TabsListProps
  extends
    PartProps<TabsListState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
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

export namespace TabsList {
  export type State = TabsListState
  export type Props = TabsListProps
}
