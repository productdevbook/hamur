import {
  ZoomableViewRoot,
  ZoomableViewViewport,
  ZoomableViewContent,
  ZoomableViewZoomIn,
  ZoomableViewZoomOut,
  ZoomableViewReset,
  ZoomableViewPan,
  ZoomableViewValue,
} from '../../../../src/zoomable-view'
import type { PartDef } from '../../renderer'

export const ZoomableView = {
  Root: {
    kind: 'part',
    directive: ZoomableViewRoot,
    tag: 'div',
    outputs: {
      onZoomChange: ['zoomChange', (event) => [event.zoom, event.details]],
      onPanChange: ['panChange', (event) => [event.value, event.details]],
    },
  } satisfies PartDef,
  Viewport: {
    kind: 'part',
    directive: ZoomableViewViewport,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Content: {
    kind: 'part',
    directive: ZoomableViewContent,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  ZoomIn: {
    kind: 'part',
    directive: ZoomableViewZoomIn,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  ZoomOut: {
    kind: 'part',
    directive: ZoomableViewZoomOut,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Reset: {
    kind: 'part',
    directive: ZoomableViewReset,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Pan: {
    kind: 'part',
    directive: ZoomableViewPan,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Value: {
    kind: 'part',
    directive: ZoomableViewValue,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
}
