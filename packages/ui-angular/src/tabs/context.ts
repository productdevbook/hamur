import { InjectionToken, inject } from '@angular/core'
import type { Signal } from '@angular/core'
import type {
  TabActivationDirection,
  TabValue,
  TabsChangeEventDetails,
  TabsOrientation,
} from '@hamur/ui-core'

/** What `Tabs.Root` shares with its parts (upstream's `TabsRootContext`). */
export interface TabsRootContextValue {
  /** The currently active tab's value. */
  value: Signal<TabValue>
  onValueChange(value: TabValue, details: TabsChangeEventDetails): void
  orientation: Signal<TabsOrientation>
  /** Gets the element of the tab with the given value (reads the tab map, so it is tracked). */
  getTabElementBySelectedValue(value: TabValue): HTMLElement | null
  /** Gets the `id` of the tab that corresponds to the given panel value. */
  getTabIdByPanelValue(panelValue: TabValue): string | undefined
  /** Gets the `id` of the panel that corresponds to the given tab value. */
  getTabPanelIdByValue(tabValue: TabValue): string | undefined
  /** The position of the active tab relative to the previously active tab. */
  tabActivationDirection: Signal<TabActivationDirection>
}

/** What `Tabs.List` shares with its tabs and indicator (upstream's `TabsListContext`). */
export interface TabsListContextValue {
  activateOnFocus: Signal<boolean>
  tabsListElement: Signal<HTMLElement | null>
}

export const TABS_ROOT = new InjectionToken<TabsRootContextValue>('BaseUiTabsRoot')
export const TABS_LIST = new InjectionToken<TabsListContextValue>('BaseUiTabsList')

export function injectTabsRootContext() {
  const context = inject(TABS_ROOT, { optional: true })
  if (context === null) {
    throw new Error(
      'Base UI: TabsRootContext is missing. Tabs parts must be placed within <Tabs.Root>.',
    )
  }
  return context
}

export function injectTabsListContext() {
  const context = inject(TABS_LIST, { optional: true })
  if (context === null) {
    throw new Error(
      'Base UI: TabsListContext is missing. TabsList parts must be placed within <Tabs.List>.',
    )
  }
  return context
}
