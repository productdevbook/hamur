import { LoadingOverlayContent, LoadingOverlayOverlay, LoadingOverlayRoot } from './parts'

export { LoadingOverlayContent, LoadingOverlayOverlay, LoadingOverlayRoot }
export type {
  LoadingOverlayContentState,
  LoadingOverlayOverlayState,
  LoadingOverlayRootState,
} from './parts'
export type {
  LoadingOverlayBlockedChangeEventDetails,
  LoadingOverlayBlockedChangeReason as LoadingOverlayBlockedChangeEventReason,
  LoadingOverlayLabels,
} from '@hamur/ui-core'

/** Every part of the loading overlay, for `imports: [LoadingOverlay]`. */
export const LoadingOverlay = [
  LoadingOverlayRoot,
  LoadingOverlayContent,
  LoadingOverlayOverlay,
] as const
