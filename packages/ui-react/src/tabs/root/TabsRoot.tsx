'use client'
import * as React from 'react'
import { setActionScope } from '@hamur/ui-core/action'
import type { ActionDetails } from '@hamur/ui-core/action'
import { rovingCompositeList, rovingCompositeRoot } from '@hamur/ui-dom/roving-focus'
import { tabsPrimitive, tabsTags } from '@hamur/ui-dom/tabs'
import type { TabsApi } from '@hamur/ui-dom/tabs'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  createParts,
  holdWrites,
  instanceContext,
  usePart,
  useRootInstance,
} from '../../internals/primitive'
import type { RootCapability, UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps, Orientation as BaseOrientation } from '../../internals/types'
import { useBaseUiId } from '../../internals/useBaseUiId'
import { useDirection } from '../../internals/direction-context/DirectionContext'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import type { REASONS } from '../../internals/reasons'
import { CompositeListContext } from '../../internals/composite/list/CompositeListContext'
import { CompositeRootContext } from '../../internals/composite/root/CompositeRootContext'
import type { TabsTab } from '../tab/TabsTab'

const tabsRoot: RootCapability = (instance, _options, props) => {
  const rtl = useDirection() === 'rtl'
  const api = instance.api as TabsApi
  holdWrites(instance, () => api.setRtl(rtl))
  const { roving } = api
  const [index, setIndex] = React.useState(roving.highlightedIndex)
  React.useEffect(() => {
    // The tab stop the Tabs set while mounting is applied in this commit; later notifications
    // come from a Tab's render, where a state write would warn.
    setIndex(roving.highlightedIndex)
    return roving.subscribe(() => queueMicrotask(() => setIndex(roving.highlightedIndex)))
  }, [roving])
  const children = React.createElement(
    CompositeRootContext.Provider,
    { value: rovingCompositeRoot(roving, index) },
    React.createElement(
      CompositeListContext.Provider,
      { value: rovingCompositeList(roving) },
      props.children as React.ReactNode,
    ),
  )
  return { props: { ...props, children } }
}

export const tabsParts = createParts(tabsPrimitive, tabsTags, tabsRoot)

// An action prop runs in a Transition, as React's `*Action` props do (decision 210, row 18).
setActionScope(React.startTransition)
const InstanceContext = instanceContext(tabsPrimitive)

/** Whether a part is placed within a `Tabs.List`. */
export const TabsListContext = React.createContext(false)

/** The instance of the parts a `Tabs.List` holds: a Tab and the Indicator. */
export function useTabsListInstance() {
  const instance = useRootInstance(InstanceContext, 'Tabs')
  if (!React.useContext(TabsListContext)) {
    throw new Error(
      'Base UI: TabsListContext is missing. TabsList parts must be placed within <Tabs.List>.',
    )
  }
  return instance
}

export const useTabsInstance = () => useRootInstance(InstanceContext, 'Tabs')

/** A tab or a panel: its key and its id are the renderer's. */
export function useTabsItem(instance: AnyInstance, slot: string, props: object, tag: string) {
  const own: UsePartProps = {
    ...props,
    partKey: React.useId(),
    id: useBaseUiId((props as { id?: string }).id),
  }
  return usePart(instance, slot, own, tag)
}

/**
 * Groups the tabs and the corresponding panels.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tabs](https://base-ui.com/react/components/tabs)
 */
export const TabsRoot = tabsParts.Root as unknown as (
  props: TabsRoot.Props & React.RefAttributes<HTMLDivElement>,
) => React.JSX.Element

export type TabsRootOrientation = BaseOrientation

export interface TabsRootState {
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

export interface TabsRootProps extends BaseUIComponentProps<'div', TabsRootState> {
  /**
   * The value of the currently active `Tab`. Use when the component is controlled.
   * When the value is `null`, no Tab will be active.
   */
  value?: TabsTab.Value | undefined
  /**
   * The default value. Use when the component is not controlled.
   * When the value is `null`, no Tab will be active.
   * @default 0
   */
  defaultValue?: TabsTab.Value | undefined
  /**
   * The component orientation (layout flow direction).
   * @default 'horizontal'
   */
  orientation?: TabsRoot.Orientation | undefined
  /**
   * Callback invoked when new value is being set.
   *
   * The event `reason` is `'none'` for user-initiated changes, such as a click
   * or keyboard navigation; `'initial'` for the first automatic selection or
   * fallback in uncontrolled roots when `defaultValue` is omitted or
   * `undefined`, including when the implicit initial value is disabled or
   * missing; `'disabled'` for automatic fallback when the selected tab becomes
   * disabled in uncontrolled roots; or `'missing'` for automatic fallback when
   * the selected tab is removed, or when an explicit `defaultValue` never
   * matches a mounted tab in uncontrolled roots.
   *
   * For automatic changes, the selected value can be `null` when no enabled Tab
   * is available as a fallback.
   *
   * Automatic changes cannot be canceled; calling `eventDetails.cancel()` for
   * `'initial'`, `'disabled'`, or `'missing'` has no effect.
   */
  onValueChange?:
    | ((value: TabsTab.Value, eventDetails: TabsRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. It runs for a change the user makes, not for an automatic fallback. While its
   * promise is pending, the tabs show the new value and their parts have `data-pending`; when it
   * rejects, the tabs show the last confirmed value again.
   * It runs inside `startTransition`.
   */
  valueChangeAction?:
    | ((
        value: TabsTab.Value,
        eventDetails: ActionDetails<TabsRoot.ChangeEventDetails>,
      ) => unknown | Promise<unknown>)
    | undefined
  /**
   * Called with the reason when `valueChangeAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?: ((error: unknown, eventDetails: TabsRoot.ChangeEventDetails) => void) | undefined
}

export type TabsRootChangeEventReason =
  | typeof REASONS.none
  | typeof REASONS.disabled
  | typeof REASONS.missing
  | typeof REASONS.initial
export type TabsRootChangeEventDetails = BaseUIChangeEventDetails<
  TabsRoot.ChangeEventReason,
  { activationDirection: TabsTab.ActivationDirection }
>

export namespace TabsRoot {
  export type State = TabsRootState
  export type Props = TabsRootProps
  export type Orientation = TabsRootOrientation
  export type ChangeEventReason = TabsRootChangeEventReason
  export type ChangeEventDetails = TabsRootChangeEventDetails
}
