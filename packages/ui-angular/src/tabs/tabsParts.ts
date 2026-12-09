import { ElementRef, booleanAttribute, computed, inject, untracked } from '@angular/core'
import type { Provider, Signal } from '@angular/core'
import { findTabKey, getTabIdByPanelValue } from '@hamur/ui-core'
import type {
  TabActivationDirection,
  TabValue,
  TabsChangeEventDetails,
  TabsOrientation,
} from '@hamur/ui-core'
import { rovingCompositeRoot } from '@hamur/ui-dom/roving-focus'
import { tabsPrimitive } from '@hamur/ui-dom/tabs'
import { tabsIndicatorPrehydrationScript } from '@hamur/ui-dom/tabs-prehydration'
import type { TabsApi, TabsView } from '@hamur/ui-dom/tabs'
import { COMPOSITE_ROOT } from '../internals/composite'
import type { CompositeRootContextValue } from '../internals/composite'
import { injectDirection } from '../internals/direction'
import { useDisabledGuard } from '../internals/disabledGuard'
import { createBaseUiId } from '../internals/ids'
import { injectOptimistic } from '../internals/optimistic'
import { usePrehydrationScript } from '../internals/prehydration'
import { derived, injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { TABS_LIST, TABS_ROOT, injectTabsListContext } from './context'
import type { TabsListContextValue, TabsRootContextValue } from './context'

export const toBoolean = (value: unknown) => booleanAttribute(value)

/** The contexts are filled by the Root's and the List's hooks, which the parts below read. */
export const provideTabsRootContext: Provider = {
  provide: TABS_ROOT,
  useFactory: () => ({}) as TabsRootContextValue,
}
export const provideTabsListContext: Provider = {
  provide: TABS_LIST,
  useFactory: () => ({}) as TabsListContextValue,
}

/** The Tabs as the composite root of the components that read one (a menu trigger in the list). */
export const provideTabsComposite: Provider = {
  provide: COMPOSITE_ROOT,
  useFactory: (): CompositeRootContextValue => {
    const root = inject(tokenOf(tabsPrimitive))
    const value = () => {
      const { roving } = instanceOf(root).api as unknown as TabsApi
      return rovingCompositeRoot(roving, roving.highlightedIndex)
    }
    return {
      get highlightedIndex() {
        return value().highlightedIndex
      },
      onHighlightedIndexChange: (index, scroll) => value().onHighlightedIndexChange(index, scroll),
      onItemFocus: (index, event) => value().onItemFocus(index, event),
      highlightItemOnHover: false,
      relayKeyboardEvent: (event) => value().relayKeyboardEvent(event),
    }
  },
}

export const injectTabsRootValue = () => inject(TABS_ROOT)
export const injectTabsListValue = () => inject(TABS_LIST)

interface View {
  state: TabsView
  options: { orientation: TabsOrientation }
}

function viewOf(root: Root) {
  const seen = derived(root, (instance, tracker) => instance.view(tracker) as unknown as View)
  return computed(() => seen().value)
}

export function injectTabsRoot(owner: Record<string, any>): PartHooks {
  const root = injectRoot(tabsPrimitive)
  const direction = injectDirection()
  const view = viewOf(root)
  const api = () => instanceOf(root).api as unknown as TabsApi
  Object.assign(inject(TABS_ROOT), {
    value: computed(() => view().state.value),
    orientation: computed(() => view().options.orientation),
    tabActivationDirection: computed(() => view().state.activationDirection),
    onValueChange: (value: TabValue, details: TabsChangeEventDetails) =>
      api().select(value, details.event as Event),
    getTabElementBySelectedValue: (value: TabValue) =>
      findTabKey(view().state.tabMap, value) as HTMLElement | null,
    getTabIdByPanelValue: (value: TabValue) =>
      getTabIdByPanelValue(view().state.tabMap.values(), value),
    getTabPanelIdByValue: (value: TabValue) => view().state.panelIds.get(value),
  } satisfies Partial<TabsRootContextValue>)
  return {
    root,
    options: injectOptimistic(root, owner, 'value'),
    props() {
      const rtl = direction() === 'rtl'
      untracked(() => api().setRtl(rtl))
      return {}
    },
  }
}

export function injectTabsCurrentValue(): Signal<TabValue> {
  return inject(TABS_ROOT).value
}

export function injectTabElementGetter() {
  return inject(TABS_ROOT).getTabElementBySelectedValue
}

export function injectTabsList(owner: { activateOnFocus(): boolean }): PartHooks {
  const root = injectRoot(tabsPrimitive)
  injectTabsRootValue()
  const view = viewOf(root)
  Object.assign(inject(TABS_LIST), {
    activateOnFocus: computed(() => owner.activateOnFocus()),
    tabsListElement: computed(() => view().state.listElement),
  } satisfies Partial<TabsListContextValue>)
  return { root, late: true }
}

const ids = new WeakMap<object, string>()

/** A tab or a panel: its key is the renderer's, and so is its id when the author gives none. */
export function injectTabsItem(owner: object): PartHooks {
  const root = injectRoot(tabsPrimitive)
  const key = Symbol('tabs-part')
  const id = createBaseUiId()
  ids.set(owner, id)
  return { root, defaults: { id }, props: () => ({ key }) }
}

export function injectTabsTab(owner: { disabled(): boolean }): PartHooks {
  injectTabsListContext()
  // A disabled tab stays focusable (roving focus), so its key events must reach the list.
  useDisabledGuard(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
    () => untracked(owner.disabled),
    () => true,
    { passKeys: true },
  )
  return injectTabsItem(owner)
}

export function injectTabId(owner: { id(): string | undefined }) {
  return computed(() => owner.id() ?? ids.get(owner))
}

export function injectTabsIndicator(owner: { renderBeforeHydration(): boolean }): PartHooks {
  const root = injectRoot(tabsPrimitive)
  injectTabsListContext()
  const view = viewOf(root)
  usePrehydrationScript(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
    tabsIndicatorPrehydrationScript,
    () => owner.renderBeforeHydration() && view().state.value != null,
  )
  return { root }
}

export type { TabActivationDirection }
