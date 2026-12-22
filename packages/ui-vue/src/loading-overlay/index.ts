import type {
  LoadingOverlayBlockedChangeEventDetails,
  LoadingOverlayBlockedChangeReason,
  LoadingOverlayLabels,
  LoadingOverlayOverlayState as CoreLoadingOverlayOverlayState,
  LoadingOverlayState as CoreLoadingOverlayState,
} from '@hamur/ui-core'
import { loadingOverlayPrimitive, loadingOverlayTags } from '@hamur/ui-dom/loading-overlay'
import type { VNode } from 'vue'
import { createParts, resolveElementTarget, usePart } from '../primitive'
import type { Parts, RootCapability } from '../primitive'
import { useIsHydrating } from '../server'

export interface LoadingOverlayRootState extends CoreLoadingOverlayState {}
export interface LoadingOverlayContentState extends CoreLoadingOverlayState {}
export interface LoadingOverlayOverlayState extends CoreLoadingOverlayOverlayState {}
export type { LoadingOverlayBlockedChangeEventDetails, LoadingOverlayLabels }
export type LoadingOverlayBlockedChangeEventReason = LoadingOverlayBlockedChangeReason

const toFocusOption = (value: unknown) => {
  if (value === undefined || typeof value === 'boolean') return value
  return () => resolveElementTarget(typeof value === 'function' ? value() : value)
}

const loadingOverlayRoot: RootCapability = {
  props: {},
  before(props) {
    const hydrating = useIsHydrating()
    return () => ({ hydrating: hydrating.value, finalFocus: toFocusOption(props.finalFocus) })
  },
  setup(instance) {
    const status = usePart(instance, 'status', 'div')
    return {
      attrs: (rest) => rest,
      end: () => [status({}, {})] as VNode[],
      after: () => [],
    }
  },
}

type LoadingOverlayParts = Parts<typeof loadingOverlayPrimitive, typeof loadingOverlayTags>

const parts: LoadingOverlayParts = createParts(
  loadingOverlayPrimitive,
  loadingOverlayTags,
  loadingOverlayRoot,
)

/**
 * Holds a region and the overlay over it while the region is busy, and has focus while the region
 * it was in is blocked. Position it, so the Overlay can cover it.
 * Renders a `<div>` element, with the status region as its last child.
 */
export const LoadingOverlayRoot: LoadingOverlayParts['Root'] = parts.Root

/**
 * The region that is blocked for every input while the overlay is shown.
 * Renders a `<div>` element.
 */
export const LoadingOverlayContent: LoadingOverlayParts['Content'] = parts.Content

/**
 * Covers the region, with the spinner, text or progress of your own, and buttons that keep
 * working. Rendered while the overlay is shown.
 * Renders a `<div>` element.
 */
export const LoadingOverlayOverlay: LoadingOverlayParts['Overlay'] = parts.Overlay

export const LoadingOverlay = {
  Root: LoadingOverlayRoot,
  Content: LoadingOverlayContent,
  Overlay: LoadingOverlayOverlay,
}
