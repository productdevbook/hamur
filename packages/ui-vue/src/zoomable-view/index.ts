import { createTextVNode } from 'vue'
import type { VNode } from 'vue'
import {
  getZoomableViewInstructionsText,
  getZoomableViewValueText,
  zoomableViewPrimitive,
  zoomableViewTags,
} from '@hamur/ui-dom/zoomable-view'
import type { ZoomableViewActions } from '@hamur/ui-dom/zoomable-view'
import type { ZoomableViewDirection } from '@hamur/ui-core'
import { createParts, useOption, usePart } from '../primitive'
import type { PartLife, Parts, RootCapability } from '../primitive'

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
export type ZoomableViewRootActions = ZoomableViewActions

export interface ZoomableViewRootState {
  /** The zoom, `1` being the fitted size. */
  zoom: number
  /** Whether the content is zoomed in. */
  zoomed: boolean
  /** Whether the content is dragged. */
  panning: boolean
  /** Whether two fingers zoom the content. */
  pinching: boolean
  /** Whether the component ignores user interaction. */
  disabled: boolean
}
export interface ZoomableViewViewportState extends ZoomableViewRootState {}
export interface ZoomableViewContentState {
  /** The zoom, `1` being the fitted size. */
  zoom: number
  /** Whether the content is zoomed in. */
  zoomed: boolean
}
export interface ZoomableViewControlState {
  /** Whether the button does nothing. */
  disabled: boolean
}
export interface ZoomableViewPanState extends ZoomableViewControlState {
  /** The way the button moves the view. */
  direction: ZoomableViewDirection
}
export interface ZoomableViewValueState {
  /** The zoom, `1` being the fitted size. */
  zoom: number
}

const zoomableViewRoot: RootCapability = {
  props: {},
  setup(instance) {
    const text = useOption(instance, getZoomableViewInstructionsText)
    const instructions = usePart(instance, 'instructions', 'div')
    const status = usePart(instance, 'status', 'div')
    return {
      attrs: (rest) => rest,
      end: () =>
        [instructions({}, {}, () => [createTextVNode(text.value)]), status({}, {})] as VNode[],
      after: () => [],
    }
  },
}

/** The author's `aria-labelledby` is a slot prop, which Vue does not declare. */
const viewportLife: PartLife = (_instance, props, attrs) => ({
  props: new Proxy(props, {
    get: (target, key: string) =>
      key === 'aria-labelledby' ? attrs['aria-labelledby'] : target[key],
  }),
})

const valueLife: PartLife = (instance) => {
  const text = useOption(instance, getZoomableViewValueText)
  return {
    children: (slot) => slot ?? (() => [createTextVNode(text.value)] as unknown as VNode[]),
  }
}

const lives = { viewport: viewportLife, value: valueLife }

/** The parts of a Zoomable View, written out so that a declaration file names them. */
export type ZoomableViewParts = Parts<
  typeof zoomableViewPrimitive,
  typeof zoomableViewTags,
  {},
  typeof lives
>

const parts: ZoomableViewParts = createParts(
  zoomableViewPrimitive,
  zoomableViewTags,
  zoomableViewRoot,
  lives,
)

/**
 * Groups the parts and holds the zoom.
 * Renders a `<div>` element, with the instructions and the status region as its last children.
 */
export const ZoomableViewRoot: ZoomableViewParts['Root'] = parts.Root
/**
 * The box the content is seen through: it takes the gestures and, with focus, the keys. Give it a
 * size and clip its overflow. Name it with `labels.viewport` or `aria-labelledby`.
 * Renders a `<div>` element.
 */
export const ZoomableViewViewport: ZoomableViewParts['Viewport'] = parts.Viewport
/**
 * What is zoomed: an image, a drawing or any box. Your CSS centres and fits it in the Viewport and
 * writes its `transform` from `--zoomable-view-zoom`, `--zoomable-view-pan-x` and
 * `--zoomable-view-pan-y`. Use `render` for an `<img>`.
 * Renders a `<div>` element.
 */
export const ZoomableViewContent: ZoomableViewParts['Content'] = parts.Content
/**
 * Zooms in by `zoomStep`.
 * Renders a `<button>` element.
 */
export const ZoomableViewZoomIn: ZoomableViewParts['ZoomIn'] = parts.ZoomIn
/**
 * Zooms out by `zoomStep`.
 * Renders a `<button>` element.
 */
export const ZoomableViewZoomOut: ZoomableViewParts['ZoomOut'] = parts.ZoomOut
/**
 * Fits the content again.
 * Renders a `<button>` element.
 */
export const ZoomableViewReset: ZoomableViewParts['Reset'] = parts.Reset
/**
 * Moves the view over a zoomed content in one direction, for those who cannot drag.
 * Renders a `<button>` element.
 */
export const ZoomableViewPan: ZoomableViewParts['Pan'] = parts.Pan
/**
 * The zoom as text, "200%" by default. A change is not announced from here.
 * Renders a `<span>` element.
 */
export const ZoomableViewValue: ZoomableViewParts['Value'] = parts.Value

export const ZoomableView = {
  Root: ZoomableViewRoot,
  Viewport: ZoomableViewViewport,
  Content: ZoomableViewContent,
  ZoomIn: ZoomableViewZoomIn,
  ZoomOut: ZoomableViewZoomOut,
  Reset: ZoomableViewReset,
  Pan: ZoomableViewPan,
  Value: ZoomableViewValue,
}
