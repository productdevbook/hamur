import { createComponent, isHydrating } from 'solid-js'
import { isServer } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { loadingOverlayPrimitive, loadingOverlayTags } from '@hamur/ui-dom/loading-overlay'
import type {
  LoadingOverlayBlockedChangeEventDetails,
  LoadingOverlayBlockedChangeReason,
  LoadingOverlayLabels,
  LoadingOverlayState as CoreLoadingOverlayState,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { followedBy } from '../internals/children'
import { createParts, usePart } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { withProps } from '../internals/withProps'

const loadingOverlayRoot: RootCapability = (instance, _options, props) => {
  const status = usePart(instance, 'status', {}, 'div')
  return {
    props: withProps(props, {
      children: { get: () => followedBy(props.children, status), enumerable: true },
    }),
  }
}

export const loadingOverlayParts = createParts(
  loadingOverlayPrimitive,
  loadingOverlayTags,
  loadingOverlayRoot,
  () => {
    const hydrating = isServer || isHydrating()
    return () => ({ hydrating })
  },
)

/**
 * Holds a region and the overlay over it while the region is busy, and has focus while the region
 * it was in is blocked. Position it, so the Overlay can cover it.
 * Renders a `<div>` element, with the status region as its last child.
 */
export function LoadingOverlayRoot(props: LoadingOverlayRootProps): JSX.Element {
  return createComponent(loadingOverlayParts.Root, props as never)
}

export interface LoadingOverlayRootState extends CoreLoadingOverlayState {}

export type { LoadingOverlayBlockedChangeEventDetails, LoadingOverlayLabels }
export type LoadingOverlayBlockedChangeEventReason = LoadingOverlayBlockedChangeReason

type LoadingOverlayFocusOption =
  | boolean
  | { current: HTMLElement | null }
  | (() => boolean | HTMLElement | null | void)

export interface LoadingOverlayRootProps
  extends
    PartProps<LoadingOverlayRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the region is busy. The component never changes it.
   * @default false
   */
  loading?: boolean | undefined
  /**
   * The milliseconds before the overlay shows and the region is blocked. A shorter load shows
   * nothing; `0` blocks at once.
   * @default 200
   */
  delay?: number | undefined
  /**
   * The milliseconds the overlay stays once shown.
   * @default 500
   */
  minDuration?: number | undefined
  /** The announced texts, in English by default. An empty text announces nothing. */
  labels?: Partial<LoadingOverlayLabels> | undefined
  /**
   * Determines the element to focus when the region is given back, when focus was in it or is in
   * the Overlay: the element that was focused by default, `false` to leave focus on the Root.
   */
  finalFocus?: LoadingOverlayFocusOption | undefined
  /**
   * Event handler called when the region is blocked and when it is given back. On `false` its
   * controls can be focused already.
   */
  onBlockedChange?:
    | ((blocked: boolean, eventDetails: LoadingOverlayBlockedChangeEventDetails) => void)
    | undefined
}

export namespace LoadingOverlayRoot {
  export type State = LoadingOverlayRootState
  export type Props = LoadingOverlayRootProps
  export type BlockedChangeEventReason = LoadingOverlayBlockedChangeEventReason
  export type BlockedChangeEventDetails = LoadingOverlayBlockedChangeEventDetails
  export type Labels = LoadingOverlayLabels
}
