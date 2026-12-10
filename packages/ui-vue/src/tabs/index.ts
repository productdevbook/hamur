import { onScopeDispose, provide, shallowRef } from 'vue'
import type {
  TabActivationDirection,
  TabMetadata,
  TabValue,
  TabsChangeEventDetails,
  TabsChangeEventReason,
  TabsOrientation,
} from '@hamur/ui-core'
import { tabsIndicatorPrehydrationScript } from '@hamur/ui-dom'
import { rovingCompositeRoot } from '@hamur/ui-dom/roving-focus'
import { tabsPrimitive, tabsTags } from '@hamur/ui-dom/tabs'
import type { TabsApi } from '@hamur/ui-dom/tabs'
import { CompositeRootKey } from '../composite'
import { useDirection } from '../direction'
import { useBaseUiId } from '../internals'
import { usePrehydrationScript } from '../prehydration'
import { createParts, useOption } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { TabsListKey, useTabsListContext } from './context'

export { useTabsListContext, useTabsRootContext } from './context'
export type { TabsListContextValue, TabsRootContextValue } from './context'

export type TabsTabValue = TabValue
export type TabsTabActivationDirection = TabActivationDirection
export type TabsTabMetadata = TabMetadata
export type TabsRootOrientation = TabsOrientation
export type TabsRootChangeEventReason = TabsChangeEventReason
export type TabsRootChangeEventDetails = TabsChangeEventDetails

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

export interface TabsRootState {
  /** The component orientation. */
  orientation: TabsOrientation
  /** The direction used for tab activation. */
  tabActivationDirection: TabActivationDirection
}
export type TabsListState = TabsRootState
export interface TabsTabState extends TabsRootState {
  disabled: boolean
  active: boolean
}
export interface TabsIndicatorState extends TabsRootState {
  activeTabPosition: TabsTabPosition | null
  activeTabSize: TabsTabSize | null
}
export interface TabsPanelState extends TabsRootState {
  hidden: boolean
  transitionStatus: 'starting' | 'ending' | undefined
}

/** The direction; the tab list is the roving focus group, so the root binds after its parts. */
const tabsRoot: RootCapability = {
  props: {},
  late: true,
  setup(instance) {
    const direction = useDirection()
    return {
      attrs(rest) {
        ;(instance.api as TabsApi).setRtl(direction.value === 'rtl')
        return rest
      },
      after: () => [],
    }
  },
}

const selectList = (state: { activateOnFocus: boolean; listElement: HTMLElement | null }) => ({
  activateOnFocus: state.activateOnFocus,
  listElement: state.listElement,
})

/** What the tabs and the indicator read from their list, and its element. */
const listLife: PartLife = (instance) => {
  const view = useOption(instance, selectList)
  const { roving } = instance.api as TabsApi
  const index = shallowRef(roving.highlightedIndex)
  onScopeDispose(roving.subscribe(() => (index.value = roving.highlightedIndex)))
  provide(CompositeRootKey, {
    ...rovingCompositeRoot(roving, 0),
    get highlightedIndex() {
      return index.value
    },
  })
  provide(TabsListKey, {
    get activateOnFocus() {
      return view.value.activateOnFocus
    },
    get tabsListElement() {
      return view.value.listElement
    },
    registerIndicatorUpdateListener(listener) {
      let first = true
      return instance.watch((tracker) => {
        void (instance.view(tracker).state as { measure: number }).measure
        if (first) first = false
        else listener()
      })
    },
    registerTabResizeObserverElement: () => () => {},
  })
}

/**
 * A part with an `id`: the author's, else a generated one, which the part renders and the links
 * between tabs and panels name. The element's `id` is an attribute the lives write.
 */
function withId(attrs: Record<string, unknown>, id: () => string | undefined) {
  return new Proxy(attrs, {
    get: (target, name, receiver) => (name === 'id' ? id() : Reflect.get(target, name, receiver)),
    has: (target, name) => name === 'id' || Reflect.has(target, name),
    ownKeys: (target) => [...new Set([...Reflect.ownKeys(target), 'id'])],
    getOwnPropertyDescriptor: (target, name) =>
      name === 'id'
        ? { value: id(), enumerable: true, configurable: true, writable: true }
        : Reflect.getOwnPropertyDescriptor(target, name),
  })
}

/** A tab's or a panel's `key` and `id` are the renderer's. */
const itemLife =
  (inList: boolean): PartLife =>
  (_instance, props, attrs, element, expose) => {
    if (inList) useTabsListContext()
    const key = useBaseUiId().value
    const generated = useBaseUiId()
    const id = {
      get value() {
        return (props.id ?? attrs.id ?? generated.value) as string
      },
    }
    expose?.({
      rootRef: {
        get current() {
          return (element() as HTMLElement | undefined) ?? null
        },
      },
    })
    return {
      props: new Proxy(props, {
        get(target, name, receiver) {
          if (name === 'partKey') return key
          if (name === 'id') return id.value
          return Reflect.get(target, name, receiver)
        },
      }),
      attrs: withId(attrs, () => id.value),
    }
  }

const indicatorLife: PartLife = (_instance, props) => {
  useTabsListContext()
  const script = usePrehydrationScript(tabsIndicatorPrehydrationScript)
  // A part that rendered on the server keeps its fragment (the span and the script) after the
  // script goes, so the span it hydrated stays.
  const withScript = props.renderBeforeHydration && script() != null
  return withScript ? { after: () => [script()] } : undefined
}

const tab = itemLife(true)
const panel = itemLife(false)
tab.props = { id: String }

const parts = createParts(tabsPrimitive, tabsTags, tabsRoot, {
  list: listLife,
  tab,
  panel,
  indicator: indicatorLife,
})

/** Groups the tabs and the corresponding panels. Renders a `<div>` element. */
export const TabsRoot = parts.Root

/** Groups the individual tab buttons. Renders a `<div>` element. */
export const TabsList = parts.List

/** An individual interactive tab button that toggles the corresponding panel. Renders a `<button>`. */
export const TabsTab = parts.Tab

/** A visual indicator that can be styled to match the position of the currently active tab. */
export const TabsIndicator = parts.Indicator

/** A panel displayed when the corresponding tab is active. Renders a `<div>` element. */
export const TabsPanel = parts.Panel

export const TabsRootDataAttributes = {
  /** Indicates the direction of the activation (based on the layout). */
  activationDirection: 'data-activation-direction',
  /** Indicates the orientation of the tabs. */
  orientation: 'data-orientation',
} as const
export const TabsListDataAttributes = TabsRootDataAttributes
export const TabsIndicatorDataAttributes = TabsRootDataAttributes
export const TabsIndicatorCssVars = {
  /** The distance from the left of the active tab to the left of the tab list. */
  activeTabLeft: '--active-tab-left',
  activeTabRight: '--active-tab-right',
  activeTabTop: '--active-tab-top',
  activeTabBottom: '--active-tab-bottom',
  activeTabWidth: '--active-tab-width',
  activeTabHeight: '--active-tab-height',
} as const
export const TabsTabDataAttributes = {
  ...TabsRootDataAttributes,
  /** Present when the tab is disabled. */
  disabled: 'data-disabled',
  /** Present when the tab is active. */
  active: 'data-active',
} as const
export const TabsPanelDataAttributes = {
  ...TabsRootDataAttributes,
  /** Indicates the index of the tab panel. */
  index: 'data-index',
  /** Present when the panel is hidden. */
  hidden: 'data-hidden',
  /** Present when the panel begins animating in. */
  startingStyle: 'data-starting-style',
  /** Present when the panel is animating out. */
  endingStyle: 'data-ending-style',
} as const

export const Tabs = {
  Root: TabsRoot,
  List: TabsList,
  Tab: TabsTab,
  Indicator: TabsIndicator,
  Panel: TabsPanel,
}

// Exported for the sake of apps that render the script themselves before hydration.
export { tabsIndicatorPrehydrationScript }
