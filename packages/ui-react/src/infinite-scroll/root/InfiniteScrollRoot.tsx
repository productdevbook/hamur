'use client'
import * as React from 'react'
import type {
  InfiniteScrollActions,
  InfiniteScrollLabels,
  InfiniteScrollLoadDetails,
  InfiniteScrollLoadReason,
  InfiniteScrollMode,
  InfiniteScrollOrientation,
  InfiniteScrollRootState as CoreInfiniteScrollRootState,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { infiniteScrollPrimitive, infiniteScrollTags } from '@hamur/ui-dom/infinite-scroll'
import type { InfiniteScrollApi } from '@hamur/ui-dom/infinite-scroll'
import type { BaseUIComponentProps } from '../../internals/types'
import { createParts, usePart, useSelect } from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'

const selectSnapshot = (state: { snapshot: unknown }) => state.snapshot

function Status(props: { instance: AnyInstance }) {
  return usePart(props.instance, 'status', {}, 'div')
}

/** The status region as the Root's last child; the controller runs after every commit of the Root. */
const infiniteScrollRoot: RootCapability = (instance, _options, props) => {
  const snapshot = useSelect(instance, selectSnapshot)
  return {
    props: {
      ...props,
      children: (
        <React.Fragment>
          {props.children as React.ReactNode}
          <Status instance={instance} />
        </React.Fragment>
      ),
    },
    commit: () => (instance.api as unknown as InfiniteScrollApi).afterRender(),
    deps: [props, snapshot],
  }
}

export const infiniteScrollParts = createParts(
  infiniteScrollPrimitive,
  infiniteScrollTags,
  infiniteScrollRoot,
)

const Root = infiniteScrollParts.Root

/**
 * Groups an infinite scroll: a stream of content that loads more at its end, and optionally at its
 * start, as the user reaches it. Holds both sides' state and renders the status region after its
 * children.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Infinite Scroll](https://base-ui.com/react/components/infinite-scroll)
 */
export const InfiniteScrollRoot = function InfiniteScrollRoot(props: InfiniteScrollRoot.Props) {
  return <Root {...(props as object)} />
} as unknown as React.ForwardRefExoticComponent<
  Omit<InfiniteScrollRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface InfiniteScrollRootState extends CoreInfiniteScrollRootState {
  /**
   * Whether either side is loading.
   */
  loading: boolean
  /**
   * Whether no item is loaded and no side is loading.
   */
  empty: boolean
  /**
   * Whether no load starts.
   */
  disabled: boolean
}

export type InfiniteScrollRootLoadEventReason = InfiniteScrollLoadReason

export type InfiniteScrollRootLoadEventDetails = InfiniteScrollLoadDetails

export type InfiniteScrollRootActions = InfiniteScrollActions

export type InfiniteScrollRootLabels = InfiniteScrollLabels

export interface InfiniteScrollRootProps extends BaseUIComponentProps<
  'div',
  InfiniteScrollRootState
> {
  /**
   * Called when a side should load more. `eventDetails.side` names the side and
   * `eventDetails.signal` aborts on `reset()` and on unmount. A returned promise keeps the side
   * loading until it settles, and a rejection sets its error, unless `loading` or `error` is passed.
   */
  onLoadMore?:
    | ((eventDetails: InfiniteScrollRoot.LoadEventDetails) => void | Promise<unknown>)
    | undefined
  /**
   * Whether the end side has more to load.
   * @default true
   */
  hasMore?: boolean | undefined
  /**
   * Whether the end side is loading. Derived from the promise `onLoadMore` returns when omitted.
   */
  loading?: boolean | undefined
  /**
   * Whether the end side's last load failed. Derived from the promise's rejection when omitted.
   */
  error?: boolean | undefined
  /**
   * Whether the start side has more to load.
   * @default false
   */
  hasMoreStart?: boolean | undefined
  /**
   * Whether the start side is loading. Derived from the promise `onLoadMore` returns when omitted.
   */
  loadingStart?: boolean | undefined
  /**
   * Whether the start side's last load failed. Derived from the promise's rejection when omitted.
   */
  errorStart?: boolean | undefined
  /**
   * Whether a side loads when the user nears it (`auto`) or only from a Trigger (`manual`).
   * @default 'auto'
   */
  mode?: InfiniteScrollMode | undefined
  /**
   * How close, in px, a Sentinel comes to the scroller's visible edge before its side loads.
   * @default 300
   */
  threshold?: number | undefined
  /**
   * The automatic loads per side, since mount or `reset()`, after which the side loads only from
   * its Trigger.
   * @default Infinity
   */
  maxAutoLoads?: number | undefined
  /**
   * The number of loaded items. Defaults to the number of mounted Articles; required with a
   * Virtualizer.
   */
  itemCount?: number | undefined
  /**
   * The number of items there are in all, written as `aria-setsize`; `-1` when unknown.
   */
  totalCount?: number | undefined
  /**
   * The axis the content scrolls along.
   * @default 'vertical'
   */
  orientation?: InfiniteScrollOrientation | undefined
  /**
   * Whether no load starts.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * The texts of the status messages. `{count}` is filled in; an empty string turns one off.
   */
  labels?: Partial<InfiniteScrollRoot.Labels> | undefined
  /**
   * A ref to imperative actions: `loadMore(side)` and `reset()`.
   */
  actionsRef?: React.Ref<InfiniteScrollRoot.Actions> | undefined
}

export namespace InfiniteScrollRoot {
  export type State = InfiniteScrollRootState
  export type Props = InfiniteScrollRootProps
  export type LoadEventReason = InfiniteScrollRootLoadEventReason
  export type LoadEventDetails = InfiniteScrollRootLoadEventDetails
  export type Actions = InfiniteScrollRootActions
  export type Labels = InfiniteScrollRootLabels
}
