import { inject } from 'vue'
import type { InjectionKey } from 'vue'
import { findTabKey, getTabIdByPanelValue } from '@hamur/ui-core'
import type {
  TabActivationDirection,
  TabMetadata,
  TabValue,
  TabsChangeEventDetails,
  TabsOrientation,
} from '@hamur/ui-core'
import { tabsPrimitive } from '@hamur/ui-dom/tabs'
import type { TabsApi } from '@hamur/ui-dom/tabs'
import type { CompositeMetadata } from '../composite'
import { injectInstance, useOption } from '../primitive'

/** What a custom part reads from the `Tabs.Root` it sits in. */
export interface TabsRootContextValue {
  readonly value: TabValue
  onValueChange(value: TabValue, details: TabsChangeEventDetails): void
  readonly orientation: TabsOrientation
  getTabElementBySelectedValue(selectedValue: TabValue): HTMLElement | null
  getTabIdByPanelValue(panelValue: TabValue): string | undefined
  getTabPanelIdByValue(tabValue: TabValue): string | undefined
  /** The root takes its panels from the panels themselves: this registers nothing. */
  registerMountedTabPanel(panelValue: TabValue, panelId: string): () => void
  /** The root takes its tabs from the roving focus: this sets nothing. */
  setTabMap(map: Map<Element, CompositeMetadata<TabMetadata>>): void
  readonly tabActivationDirection: TabActivationDirection
}

interface TabsView {
  value: TabValue
  tabMap: Map<Element, TabMetadata>
  panelIds: ReadonlyMap<TabValue, string>
  activationDirection: TabActivationDirection
}

const select = (state: TabsView, options: { orientation: TabsOrientation }) => ({
  value: state.value,
  tabMap: state.tabMap,
  panelIds: state.panelIds,
  orientation: options.orientation,
  activationDirection: state.activationDirection,
})

/** The nearest `Tabs.Root`'s context; it throws outside one. */
export function useTabsRootContext(): TabsRootContextValue {
  const instance = injectInstance(tabsPrimitive)
  if (!instance) {
    throw new Error(
      'Base UI: TabsRootContext is missing. Tabs parts must be placed within <Tabs.Root>.',
    )
  }
  const api = instance.api as unknown as TabsApi
  const view = useOption(instance, select)
  return {
    get value() {
      return view.value.value
    },
    get orientation() {
      return view.value.orientation
    },
    get tabActivationDirection() {
      return view.value.activationDirection
    },
    onValueChange: (value, details) => api.select(value, details.event, details),
    getTabElementBySelectedValue: (value) =>
      findTabKey(view.value.tabMap, value) as HTMLElement | null,
    getTabIdByPanelValue: (value) => getTabIdByPanelValue(view.value.tabMap.values(), value),
    getTabPanelIdByValue: (value) => view.value.panelIds.get(value),
    registerMountedTabPanel: () => () => {},
    setTabMap: () => {},
  }
}

/** What the tabs and indicators read from the tab list. */
export interface TabsListContextValue {
  readonly activateOnFocus: boolean
  registerIndicatorUpdateListener(listener: () => void): () => void
  /** The list observes its tabs itself: this observes nothing. */
  registerTabResizeObserverElement(element: HTMLElement): () => void
  readonly tabsListElement: HTMLElement | null
}

export const TabsListKey: InjectionKey<TabsListContextValue> = Symbol('TabsList')

/** The nearest `Tabs.List`'s context; it throws outside one. */
export function useTabsListContext() {
  const context = inject(TabsListKey, undefined)
  if (context === undefined) {
    throw new Error(
      'Base UI: TabsListContext is missing. TabsList parts must be placed within <Tabs.List>.',
    )
  }
  return context
}
