import type {
  ZoomableViewDirection,
  ZoomableViewLabels,
  ZoomableViewOffset,
  ZoomableViewPanChangeEventDetails,
  ZoomableViewPanChangeReason,
  ZoomableViewWheelZoom,
  ZoomableViewZoomChangeEventDetails,
  ZoomableViewZoomChangeReason,
} from '@hamur/ui-core'
import type { ZoomableViewActions } from '@hamur/ui-dom/zoomable-view'
import type { PartProps } from '../internals/primitive.svelte'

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

export type { ZoomableViewDirection, ZoomableViewLabels, ZoomableViewOffset, ZoomableViewWheelZoom }
export type ZoomableViewRootActions = ZoomableViewActions
export type ZoomableViewZoomChangeEventReason = ZoomableViewZoomChangeReason
export type ZoomableViewPanChangeEventReason = ZoomableViewPanChangeReason
export type { ZoomableViewZoomChangeEventDetails, ZoomableViewPanChangeEventDetails }

export interface ZoomableViewRootProps extends Omit<PartProps<ZoomableViewRootState>, 'ref'> {
  ref?: HTMLDivElement | null | undefined
  /**
   * The zoom, `1` being the fitted size.
   */
  zoom?: number | undefined
  /**
   * The zoom when the component is initially rendered.
   * @default 1
   */
  defaultZoom?: number | undefined
  /**
   * Event handler called when the zoom changes.
   */
  onZoomChange?:
    | ((zoom: number, eventDetails: ZoomableViewZoomChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called when the content moves: its offset in px from where it is fitted.
   */
  onPanChange?:
    | ((pan: ZoomableViewOffset, eventDetails: ZoomableViewPanChangeEventDetails) => void)
    | undefined
  /**
   * The smallest zoom.
   * @default 1
   */
  minZoom?: number | undefined
  /**
   * The largest zoom.
   * @default 4
   */
  maxZoom?: number | undefined
  /**
   * How much a key or a button changes the zoom. A notch of the wheel changes it by the same
   * share of the zoom.
   * @default 0.5
   */
  zoomStep?: number | undefined
  /**
   * When the wheel zooms: with Ctrl or Cmd held and with a trackpad pinch, always, or never.
   * Without zooming, the wheel pans a zoomed content and scrolls the page at its edge.
   * @default 'ctrl'
   */
  wheelZoom?: ZoomableViewWheelZoom | undefined
  /**
   * Whether two fingers zoom the content.
   * @default true
   */
  pinchZoom?: boolean | undefined
  /**
   * Whether a double tap or a double click zooms to the image's own pixels, at least to `2`, and
   * back.
   * @default true
   */
  doubleTapZoom?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * The texts, in English by default. `{percent}` is replaced in `value` and `zoomStatus`; an
   * empty `zoomStatus` is not announced.
   */
  labels?: Partial<ZoomableViewLabels> | undefined
  /**
   * A ref to imperative actions: `zoomIn()`, `zoomOut()`, `zoomTo(zoom, point)`, `panBy(x, y)`
   * and `reset()`.
   */
  actionsRef?: { current: ZoomableViewRootActions | null } | undefined
}

export interface ZoomableViewViewportProps extends Omit<
  PartProps<ZoomableViewViewportState>,
  'ref'
> {
  ref?: HTMLDivElement | null | undefined
}

export interface ZoomableViewContentProps extends Omit<PartProps<ZoomableViewContentState>, 'ref'> {
  ref?: HTMLDivElement | null | undefined
}

export type ZoomableViewZoomInState = ZoomableViewControlState

export interface ZoomableViewZoomInProps extends Omit<PartProps<ZoomableViewZoomInState>, 'ref'> {
  ref?: HTMLButtonElement | null | undefined
  /**
   * Whether the button should ignore user interaction. It stays focusable.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: unknown
}

export type ZoomableViewZoomOutState = ZoomableViewControlState

export interface ZoomableViewZoomOutProps extends Omit<PartProps<ZoomableViewZoomOutState>, 'ref'> {
  ref?: HTMLButtonElement | null | undefined
  /**
   * Whether the button should ignore user interaction. It stays focusable.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: unknown
}

export type ZoomableViewResetState = ZoomableViewControlState

export interface ZoomableViewResetProps extends Omit<PartProps<ZoomableViewResetState>, 'ref'> {
  ref?: HTMLButtonElement | null | undefined
  /**
   * Whether the button should ignore user interaction. It stays focusable.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: unknown
}

export interface ZoomableViewPanProps extends Omit<PartProps<ZoomableViewPanState>, 'ref'> {
  ref?: HTMLButtonElement | null | undefined
  /**
   * The way the view moves over the content.
   */
  direction: ZoomableViewDirection
  /**
   * Whether the button should ignore user interaction. It stays focusable.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: unknown
}

export interface ZoomableViewValueProps extends Omit<PartProps<ZoomableViewValueState>, 'ref'> {
  ref?: HTMLSpanElement | null | undefined
}
