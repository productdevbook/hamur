import { createComponent, createEffect, createSignal, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  InfiniteScrollActions,
  InfiniteScrollLabels,
  InfiniteScrollLoadDetails,
  InfiniteScrollLoadReason,
  InfiniteScrollMode,
  InfiniteScrollOrientation,
  InfiniteScrollRootState as CoreInfiniteScrollRootState,
} from '@hamur/ui-core'
import { optionKeys } from '@hamur/ui-core/primitive/index'
import { infiniteScrollPrimitive, infiniteScrollTags } from '@hamur/ui-dom/infinite-scroll'
import type { InfiniteScrollApi } from '@hamur/ui-dom/infinite-scroll'
import type { PartProps } from '../internals/Element'
import { followedBy } from '../internals/children'
import { createParts, usePart, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { withProps } from '../internals/withProps'
import type { RefInput } from '../internals/refs'
import { articleNotifiers } from './context'

const OPTIONS = optionKeys(infiniteScrollPrimitive)

/** Runs `run` after each change of `deps`, once the parts that mounted in the same pass are bound. */
function createCommit(deps: () => unknown, run: () => void) {
  const [pass, setPass] = createSignal(0, { ownedWrite: true })
  createEffect(deps, () => {
    setPass((count) => count + 1)
  })
  createEffect(pass, () => untrack(run), { defer: true })
}
const selectSnapshot = (state: { snapshot: unknown }) => state.snapshot

/** The status region as the Root's last child; the controller runs after every commit and every Article that came or went. */
const infiniteScrollRoot: RootCapability = (instance, options, props) => {
  const snapshot = useSelect(instance, selectSnapshot)
  const [articles, setArticles] = createSignal(0, { ownedWrite: true })
  articleNotifiers.set(instance, () => setArticles((count) => count + 1))
  const status = usePart(instance, 'status', {}, 'div')
  return {
    props: withProps(props, {
      children: { get: () => followedBy(props.children, status), enumerable: true },
    }),
    after: () => {
      createCommit(
        () => [snapshot(), articles(), ...OPTIONS.map((name) => options[name])] as const,
        () => {
          ;(instance.api as unknown as InfiniteScrollApi).afterRender()
        },
      )
    },
  }
}

export const infiniteScrollParts = createParts(
  infiniteScrollPrimitive,
  infiniteScrollTags,
  infiniteScrollRoot,
)

/**
 * Groups an infinite scroll: a stream of content that loads more at its end, and optionally at its
 * start, as the user reaches it. Holds both sides' state and renders the status region after its
 * children.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Infinite Scroll](https://base-ui.com/react/components/infinite-scroll)
 */
export function InfiniteScrollRoot(props: InfiniteScrollRootProps): JSX.Element {
  return createComponent(infiniteScrollParts.Root, props as never)
}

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

export interface InfiniteScrollRootProps
  extends
    PartProps<InfiniteScrollRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Called when a side should load more. `eventDetails.side` names the side and
   * `eventDetails.signal` aborts on `reset()` and on unmount. A returned promise keeps the side
   * loading until it settles, and a rejection sets its error, unless `loading` or `error` is passed.
   */
  onLoadMore?:
    | ((eventDetails: InfiniteScrollRootLoadEventDetails) => void | Promise<unknown>)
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
  labels?: Partial<InfiniteScrollRootLabels> | undefined
  /**
   * A ref to imperative actions: `loadMore(side)` and `reset()`.
   */
  actionsRef?: RefInput<InfiniteScrollRootActions>
}

export namespace InfiniteScrollRoot {
  export type State = InfiniteScrollRootState
  export type Props = InfiniteScrollRootProps
  export type LoadEventReason = InfiniteScrollRootLoadEventReason
  export type LoadEventDetails = InfiniteScrollRootLoadEventDetails
  export type Actions = InfiniteScrollRootActions
  export type Labels = InfiniteScrollRootLabels
}
