import {
  ZoomableViewRoot,
  ZoomableViewViewport,
  ZoomableViewContent,
  ZoomableViewZoomIn,
  ZoomableViewZoomOut,
  ZoomableViewReset,
  ZoomableViewPan,
  ZoomableViewValue,
} from './parts'

export {
  ZoomableViewRoot,
  ZoomableViewViewport,
  ZoomableViewContent,
  ZoomableViewZoomIn,
  ZoomableViewZoomOut,
  ZoomableViewReset,
  ZoomableViewPan,
  ZoomableViewValue,
}
export type {
  ZoomableViewRootState,
  ZoomableViewViewportState,
  ZoomableViewContentState,
  ZoomableViewZoomInState,
  ZoomableViewZoomOutState,
  ZoomableViewResetState,
  ZoomableViewPanState,
  ZoomableViewValueState,
} from './parts'
export type {
  ZoomableViewDirection,
  ZoomableViewLabels,
  ZoomableViewOffset,
  ZoomableViewWheelZoom,
  ZoomableViewZoomChangeEventDetails,
  ZoomableViewPanChangeEventDetails,
  ZoomableViewZoomChangeReason as ZoomableViewZoomChangeEventReason,
  ZoomableViewPanChangeReason as ZoomableViewPanChangeEventReason,
} from '@hamur/ui-core'
export type { ZoomableViewActions as ZoomableViewRootActions } from '@hamur/ui-dom/zoomable-view'

/** Every part of the zoomable view, for `imports: [ZoomableView]`. */
export const ZoomableView = [
  ZoomableViewRoot,
  ZoomableViewViewport,
  ZoomableViewContent,
  ZoomableViewZoomIn,
  ZoomableViewZoomOut,
  ZoomableViewReset,
  ZoomableViewPan,
  ZoomableViewValue,
] as const
