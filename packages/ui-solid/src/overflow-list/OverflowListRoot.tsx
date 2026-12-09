import { createComponent, createEffect, createMemo, merge, onSettled, untrack } from 'solid-js'
import { isServer } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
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
import { useCSPContext } from '../csp-provider'
import type { PartProps } from '../internals/Element'
import { followedBy } from '../internals/children'
import { useIsHydrating } from '../internals/hydration'
import { createParts, useRootInstance, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { applyRefs } from '../internals/refs'
import type { RefInput } from '../internals/refs'

const selectSnapshot = (state: { snapshot: unknown }) => state.snapshot

/** The prehydration script as the Root's last child; the controller checks the row after every commit. */
const overflowListRoot: RootCapability = (instance, options, props) => {
  const csp = useCSPContext()
  const hydrating = useIsHydrating()
  const snapshot = useSelect(instance, selectSnapshot)
  const script = untrack(() =>
    options.renderBeforeHydration && hydrating() ? (
      <script
        nonce={csp().nonce}
        innerHTML={getOverflowListPrehydrationScript({
          collapseFrom: options.collapseFrom ?? 'end',
          maxVisibleItems: options.maxVisibleItems,
        })}
      />
    ) : null,
  )
  // Hydrating, or rendered by another component whose children are read later, the Root's element
  // binds before its Items', and the first pass must see the Items: it mounts a microtask later.
  if (!isServer && untrack(() => hydrating() || props.render !== undefined)) {
    const api = instance.api as unknown as OverflowListApi
    const attachRoot = api.attachRoot
    api.attachRoot = (element) => {
      let stop: (() => void) | undefined
      let gone = false
      queueMicrotask(() => {
        if (!gone) stop = attachRoot(element)
      })
      return () => {
        gone = true
        stop?.()
      }
    }
  }
  const commit = () => untrack(() => (instance.api as unknown as OverflowListApi).afterRender())
  const after = () => {
    // Once the tree has settled, the Items are registered: effects do not run in the order the
    // parts were made while hydrating.
    onSettled(commit)
    createEffect(
      () => [options.orientation, options.collapseFrom, options.maxVisibleItems, snapshot()],
      commit,
      { defer: true },
    )
    return null
  }
  if (!script) return { props, after }
  return {
    props: merge(props, {
      get children() {
        return followedBy(props.children, script)
      },
    }),
    after,
  }
}

/** A ref array is the author's to pass: the primitive takes one callback or object, so one callback applies them all. */
const overflowListRefs = (props: { actionsRef?: RefInput<OverflowListActions> }) => {
  const actionsRef = createMemo(() => {
    const source = props.actionsRef
    return source === undefined
      ? undefined
      : (value: OverflowListActions | null) => applyRefs(source, value)
  })
  return () => ({ actionsRef: actionsRef() })
}

export const overflowListParts = createParts(
  overflowListPrimitive,
  overflowListTags,
  overflowListRoot,
  overflowListRefs,
)

/** The Root's instance; a part outside a Root throws. */
export const useOverflowListInstance = () => useRootInstance(overflowListPrimitive, 'OverflowList')

/**
 * Groups a row that shows as many of its Items as fit on one line and hides the rest behind an
 * Indicator holding the app's trigger. Writes no role: give it another component's root through
 * `render` (`Toolbar.Root`, `Tabs.List`, `Breadcrumb.List`) or a list element.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Overflow List](https://base-ui.com/react/components/overflow-list)
 */
export function OverflowListRoot(props: OverflowListRootProps): JSX.Element {
  return createComponent(overflowListParts.Root, props as never)
}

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

export interface OverflowListRootProps
  extends
    PartProps<OverflowListRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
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
  actionsRef?: RefInput<OverflowListRoot.Actions>
  /**
   * Whether to fit the server-rendered row with an inline script before Solid hydrates.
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
