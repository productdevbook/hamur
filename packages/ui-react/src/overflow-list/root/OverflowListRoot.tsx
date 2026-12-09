'use client'
import * as React from 'react'
import type {
  OverflowListActions,
  OverflowListChangeEventDetails,
  OverflowListChangeReason,
  OverflowListCollapseFrom,
  OverflowListHiddenItem,
  OverflowListLabels,
  OverflowListOrientation,
  OverflowListRootState as CoreOverflowListRootState,
} from '@hamur/ui-core'
import { getOverflowListPrehydrationScript } from '@hamur/ui-dom'
import { overflowListPrimitive, overflowListTags } from '@hamur/ui-dom/overflow-list'
import type { OverflowListApi } from '@hamur/ui-dom/overflow-list'
import { PrehydrationScript } from '../../internals/PrehydrationScript'
import type { BaseUIComponentProps } from '../../internals/types'
import { createParts, instanceContext, useRootInstance, useSelect } from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'

const selectSnapshot = (state: { snapshot: unknown }) => state.snapshot

/** The prehydration script as the Root's last child; the controller checks the row after every commit. */
const overflowListRoot: RootCapability = (instance, _options, props) => {
  const snapshot = useSelect(instance, selectSnapshot)
  const { renderBeforeHydration, collapseFrom, maxVisibleItems } = instance.options as {
    renderBeforeHydration: boolean
    collapseFrom: OverflowListCollapseFrom
    maxVisibleItems: number | undefined
  }
  return {
    props: renderBeforeHydration
      ? {
          ...props,
          children: (
            <React.Fragment>
              {props.children as React.ReactNode}
              <PrehydrationScript
                script={getOverflowListPrehydrationScript({ collapseFrom, maxVisibleItems })}
              />
            </React.Fragment>
          ),
        }
      : props,
    commit: () => (instance.api as unknown as OverflowListApi).afterRender(),
    deps: [props, snapshot],
  }
}

export const overflowListParts = createParts(
  overflowListPrimitive,
  overflowListTags,
  overflowListRoot,
)

const RootContext = instanceContext(overflowListPrimitive)

/** The Root's instance; a part outside a Root throws. */
export const useOverflowListInstance = () => useRootInstance(RootContext, 'OverflowList')

/**
 * Groups a row that shows as many of its Items as fit on one line and hides the rest behind an
 * Indicator holding the app's trigger. Writes no role: give it another component's root through
 * `render` (`Toolbar.Root`, `Tabs.List`, `Breadcrumb.List`) or a list element.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Overflow List](https://base-ui.com/react/components/overflow-list)
 */
export const OverflowListRoot =
  overflowListParts.Root as unknown as React.FC<OverflowListRoot.Props>

export interface OverflowListRootState extends CoreOverflowListRootState {
  /**
   * The number of hidden Items.
   */
  hiddenCount: number
  /**
   * Whether an Item is hidden.
   */
  overflowing: boolean
  /**
   * The axis the Items are measured on.
   */
  orientation: OverflowListOrientation
}

export type OverflowListRootChangeEventReason = OverflowListChangeReason

export type OverflowListRootChangeEventDetails = OverflowListChangeEventDetails

export type OverflowListRootActions = OverflowListActions

export type OverflowListRootLabels = OverflowListLabels

export type OverflowListRootHiddenItem = OverflowListHiddenItem

export interface OverflowListRootProps extends BaseUIComponentProps<'div', OverflowListRootState> {
  /**
   * The axis the Items are measured on.
   * @default 'horizontal'
   */
  orientation?: OverflowListOrientation | undefined
  /**
   * The side whose Items hide first, among Items of equal priority.
   * @default 'end'
   */
  collapseFrom?: OverflowListCollapseFrom | undefined
  /**
   * The most Items shown, pinned ones included. The measurement can only hide more.
   */
  maxVisibleItems?: number | undefined
  /**
   * Called when the set of hidden Items changes, with the hidden Items in DOM order.
   */
  onHiddenItemsChange?:
    | ((
        hiddenItems: OverflowListRoot.HiddenItem[],
        eventDetails: OverflowListRoot.ChangeEventDetails,
      ) => void)
    | undefined
  /**
   * The trigger's name, given to the Indicator's state as `label`; `{count}` is replaced by the
   * number of hidden Items.
   */
  labels?: Partial<OverflowListRoot.Labels> | undefined
  /**
   * A ref to imperative actions: `measure()` measures again.
   */
  actionsRef?: React.Ref<OverflowListRoot.Actions> | undefined
  /**
   * Whether to fit the server-rendered row with an inline script before React hydrates.
   * @default false
   */
  renderBeforeHydration?: boolean | undefined
}

export namespace OverflowListRoot {
  export type State = OverflowListRootState
  export type Props = OverflowListRootProps
  export type ChangeEventReason = OverflowListRootChangeEventReason
  export type ChangeEventDetails = OverflowListRootChangeEventDetails
  export type Actions = OverflowListRootActions
  export type Labels = OverflowListRootLabels
  export type HiddenItem = OverflowListRootHiddenItem
}
