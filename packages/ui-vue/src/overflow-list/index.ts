import { Fragment, defineComponent, h, onMounted, onUpdated } from 'vue'
import type { VNode } from 'vue'
import type {
  OverflowListActions,
  OverflowListChangeEventDetails,
  OverflowListChangeReason,
  OverflowListHiddenItem,
  OverflowListIndicatorState as CoreOverflowListIndicatorState,
  OverflowListItemState as CoreOverflowListItemState,
  OverflowListLabels,
  OverflowListOrientation,
  OverflowListRootState as CoreOverflowListRootState,
} from '@hamur/ui-core'
import { getOverflowListPrehydrationScript } from '@hamur/ui-dom'
import {
  getOverflowListHiddenItems,
  overflowListPrimitive,
  overflowListTags,
} from '@hamur/ui-dom/overflow-list'
import type { OverflowListApi } from '@hamur/ui-dom/overflow-list'
import { usePrehydrationScript } from '../prehydration'
import { createParts, injectInstance, useOption } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { withoutAttrs } from '../primitive-form'
import { createStyleApplier } from '../style'

export type OverflowListRootChangeEventReason = OverflowListChangeReason
export type OverflowListRootChangeEventDetails = OverflowListChangeEventDetails
export type OverflowListRootActions = OverflowListActions
export type OverflowListRootLabels = OverflowListLabels
export type OverflowListRootHiddenItem = OverflowListHiddenItem
export type OverflowListHiddenItemsEntry = OverflowListHiddenItem

export interface OverflowListRootState extends CoreOverflowListRootState {
  /** The number of hidden Items. */
  hiddenCount: number
  /** Whether an Item is hidden. */
  overflowing: boolean
  /** The axis the Items are measured on. */
  orientation: OverflowListOrientation
}

export interface OverflowListItemState extends CoreOverflowListItemState {
  /** Whether the Item is hidden. */
  hidden: boolean
  /** Whether the Item is never hidden. */
  pinned: boolean
}

export interface OverflowListIndicatorState extends CoreOverflowListIndicatorState {
  /** The number of hidden Items. */
  hiddenCount: number
  /** The trigger's name, from the Root's `labels`. */
  label: string
}

export const OverflowListRootDataAttributes = {
  /** Present while an Item is hidden. */
  overflowing: 'data-overflowing',
  /** The axis the Items are measured on. */
  orientation: 'data-orientation',
} as const

export const OverflowListItemDataAttributes = {
  /** Present when the Item is pinned: it is never hidden. */
  pinned: 'data-pinned',
} as const

export const OverflowListIndicatorDataAttributes = {
  /** The number of hidden Items. */
  hiddenCount: 'data-hidden-count',
} as const

const selectSnapshot = (state: { snapshot: unknown }) => state.snapshot
const selectMarked = (state: { hydrated: boolean }, options: { renderBeforeHydration: boolean }) =>
  options.renderBeforeHydration && !state.hydrated
const selectHiddenItems = (state: any, options: any) => getOverflowListHiddenItems(state, options)

/**
 * The script in a component of its own: its `hydrating` flag flips once mounted, and the Root must
 * not render for it before its Items have registered.
 */
const PrehydrationScript = defineComponent({
  props: { collapseFrom: String, maxVisibleItems: Number },
  setup(props) {
    const script = usePrehydrationScript(
      getOverflowListPrehydrationScript({
        collapseFrom: props.collapseFrom as 'start' | 'end',
        maxVisibleItems: props.maxVisibleItems,
      }),
    )
    return () => script()
  },
})

/**
 * The script as the Root's last child while hydrating; the controller checks the row after every
 * commit, and the Root keeps the size something else gave it (`style`).
 */
const overflowListRoot: RootCapability = {
  props: {},
  late: true,
  setup(instance, props) {
    const snapshot = useOption(instance, selectSnapshot)
    const afterRender = () => (instance.api as unknown as OverflowListApi).afterRender()
    onMounted(afterRender)
    onUpdated(afterRender)
    let root: Element | undefined
    const style = createStyleApplier(() => (root as HTMLElement | undefined) ?? null)
    return {
      attrs(rest) {
        void snapshot.value
        return rest
      },
      after: () => [],
      end: () =>
        props.renderBeforeHydration
          ? [
              h(PrehydrationScript, {
                collapseFrom: props.collapseFrom as 'start' | 'end',
                maxVisibleItems: props.maxVisibleItems as number | undefined,
              }),
            ]
          : [],
      style,
      element(element) {
        root = element
        style.reset()
      },
    }
  },
}

/** Vue's own hydration hint: the prehydration script changes `hidden` and the count before Vue hydrates. */
const marking = (instance: Parameters<PartLife>[0], attrs: Record<string, unknown>) => {
  const marked = useOption(instance, selectMarked)
  return withoutAttrs(attrs, [], {
    get 'data-allow-mismatch'() {
      return attrs['data-allow-mismatch'] ?? (marked.value ? 'attribute' : undefined)
    },
  })
}

const itemLife: PartLife = (instance, props, attrs, element) => {
  const key = {}
  return {
    style: createStyleApplier(() => element() as HTMLElement | null),
    props: new Proxy(props, {
      get: (target, name) => (name === 'partKey' ? key : target[name as string]),
    }),
    attrs: marking(instance, attrs),
  }
}

const indicatorLife: PartLife<
  {},
  { default?: (slot: OverflowListIndicatorState & { state: OverflowListIndicatorState }) => VNode[] }
> = (instance, _props, attrs, element) => ({
  style: createStyleApplier(() => element() as HTMLElement | null),
  attrs: marking(instance, attrs),
  children: (slot) => slot && (({ state }) => slot({ ...state, state } as never)),
})

const parts = createParts(overflowListPrimitive, overflowListTags, overflowListRoot, {
  item: itemLife,
  indicator: indicatorLife,
})

/**
 * Groups a row that shows as many of its Items as fit on one line and hides the rest behind an
 * Indicator holding the app's trigger. Writes no role: give it another component's root through
 * `render` (`Toolbar.Root`, `Tabs.List`, `Breadcrumb.List`) or a list element.
 * Renders a `<div>` element.
 */
export const OverflowListRoot = parts.Root

/**
 * One Item of the row. Hidden with the `hidden` attribute while it does not fit.
 * Renders a `<div>` element.
 */
export const OverflowListItem = parts.Item

/**
 * Holds the app's trigger for the hidden Items, placed where the trigger belongs. Hidden while no
 * Item is hidden, unless `alwaysVisible`. The default slot receives `{ hiddenCount, label }`.
 * Renders a `<div>` element.
 */
export const OverflowListIndicator = parts.Indicator

/**
 * Calls its default slot once per hidden Item, in DOM order, with `{ value, index }`. Placed
 * inside the app's popup.
 * Doesn't render its own HTML element.
 */
export const OverflowListHiddenItems = /* @__PURE__ */ defineComponent({
  name: 'OverflowListHiddenItems',
  inheritAttrs: false,
  setup(_props, { slots }) {
    const instance = injectInstance(overflowListPrimitive)
    if (!instance) {
      throw new Error(
        'Base UI: OverflowListRootContext is missing. OverflowList parts must be placed within ' +
          '<OverflowList.Root>.',
      )
    }
    const entries = useOption(instance, selectHiddenItems)
    return () =>
      (entries.value as OverflowListHiddenItem[]).map((entry) =>
        h(Fragment, { key: entry.index }, slots.default?.(entry)),
      )
  },
})

export const OverflowList = {
  Root: OverflowListRoot,
  Item: OverflowListItem,
  Indicator: OverflowListIndicator,
  HiddenItems: OverflowListHiddenItems,
}
