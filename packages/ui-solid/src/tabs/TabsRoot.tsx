import { createComponent, createRenderEffect, createUniqueId, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  ActionDetails,
  TabsActionState,
  TabsChangeEventDetails,
  TabsChangeEventReason,
  TabsOrientation,
  TabsState,
  TabValue,
} from '@hamur/ui-core'
import { tabsPrimitive } from '@hamur/ui-dom/tabs'
import { tabsTags } from '@hamur/ui-dom/tabs'
import type { TabsApi } from '@hamur/ui-dom/tabs'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type { PartProps } from '../internals/Element'
import { useDirection } from '../internals/direction'
import { useBaseUiId } from '../internals/ids'
import { createParts, usePart, useRootInstance } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { withProps } from '../internals/withProps'
import { useTabsListContext } from './context'

const tabsRoot: RootCapability = (instance, _options, props) => {
  const direction = useDirection()
  const api = instance.api as TabsApi
  const write = () => untrack(() => api.setRtl(direction() === 'rtl'))
  write()
  createRenderEffect(direction, write, { defer: true })
  return { props }
}

const parts = createParts(tabsPrimitive, tabsTags, tabsRoot)

export const useTabsInstance = () => useRootInstance(tabsPrimitive, 'Tabs')

/** The instance of the parts a `Tabs.List` holds: a Tab and the Indicator. */
export function useTabsListInstance() {
  const instance = useTabsInstance()
  useTabsListContext()
  return instance
}

/** A tab or a panel: its key and its id are the renderer's. */
export function useTabsItem(instance: AnyInstance, slot: string, props: object, tag: string) {
  const key = createUniqueId()
  const id = useBaseUiId(() => (props as { id?: string }).id)
  const own = withProps(props, {
    key: { value: key, enumerable: true },
    id: { get: id, enumerable: true },
  })
  return usePart(instance, slot, own, tag)
}

/**
 * Groups the tabs and the corresponding panels.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tabs](https://base-ui.com/react/components/tabs)
 */
export function TabsRoot(props: TabsRootProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export type TabsRootOrientation = TabsOrientation
export type TabsRootState = TabsState & TabsActionState
export type TabsRootChangeEventReason = TabsChangeEventReason
export type TabsRootChangeEventDetails = TabsChangeEventDetails

export interface TabsRootProps
  extends
    PartProps<TabsRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'class' | 'style' | 'ref' | 'children' | 'defaultValue' | 'onChange'
    > {
  /**
   * The value of the currently active `Tab`. Use when the component is controlled.
   * When the value is `null`, no Tab will be active.
   */
  value?: TabValue | undefined
  /**
   * The default value. Use when the component is not controlled.
   * When the value is `null`, no Tab will be active.
   * @default 0
   */
  defaultValue?: TabValue | undefined
  /**
   * The component orientation (layout flow direction).
   * @default 'horizontal'
   */
  orientation?: TabsRootOrientation | undefined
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
  onValueChange?: ((value: TabValue, eventDetails: TabsRootChangeEventDetails) => void) | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. It runs for a change the user makes, not for an automatic fallback. While its
   * promise is pending, the tabs show the new value and their parts have `data-pending`; when it
   * rejects, the tabs show the last confirmed value again.
   */
  valueChangeAction?:
    | ((value: TabValue, eventDetails: ActionDetails<TabsRootChangeEventDetails>) => unknown)
    | undefined
  /**
   * Called with the reason when `valueChangeAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?: ((error: unknown, eventDetails: TabsRootChangeEventDetails) => void) | undefined
}

export namespace TabsRoot {
  export type Orientation = TabsRootOrientation
  export type State = TabsRootState
  export type Props = TabsRootProps
  export type ChangeEventReason = TabsRootChangeEventReason
  export type ChangeEventDetails = TabsRootChangeEventDetails
}
