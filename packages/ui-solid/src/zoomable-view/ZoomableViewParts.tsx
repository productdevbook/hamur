import { createComponent, createMemo, merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getZoomableViewValueText, zoomableViewPrimitive } from '@hamur/ui-dom/zoomable-view'
import type { ZoomableViewDirection } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { zoomableViewParts } from './ZoomableViewRoot'
import type { ZoomableViewRootState } from './ZoomableViewRoot'

/**
 * The box the content is seen through: it takes the gestures and, with focus, the keys. Give it a
 * size and clip its overflow. Name it with `labels.viewport` or `aria-labelledby`.
 * Renders a `<div>` element.
 */
export function ZoomableViewViewport(props: ZoomableViewViewportProps): JSX.Element {
  return createComponent(zoomableViewParts.Viewport, props as never)
}

export type ZoomableViewViewportState = ZoomableViewRootState

export interface ZoomableViewViewportProps
  extends
    PartProps<ZoomableViewViewportState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace ZoomableViewViewport {
  export type State = ZoomableViewViewportState
  export type Props = ZoomableViewViewportProps
}

/**
 * What is zoomed: an image, a drawing or any box. Your CSS centres and fits it in the Viewport and
 * writes its `transform` from `--zoomable-view-zoom`, `--zoomable-view-pan-x` and
 * `--zoomable-view-pan-y`. Use `render` for an `<img>`.
 * Renders a `<div>` element.
 */
export function ZoomableViewContent(props: ZoomableViewContentProps): JSX.Element {
  return createComponent(zoomableViewParts.Content, props as never)
}

export interface ZoomableViewContentState {
  /** The zoom, `1` being the fitted size. */
  zoom: number
  /** Whether the content is zoomed in. */
  zoomed: boolean
}

export interface ZoomableViewContentProps
  extends
    PartProps<ZoomableViewContentState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace ZoomableViewContent {
  export type State = ZoomableViewContentState
  export type Props = ZoomableViewContentProps
}

/**
 * Zooms in by `zoomStep`.
 * Renders a `<button>` element.
 */
export function ZoomableViewZoomIn(props: ZoomableViewZoomInProps): JSX.Element {
  return createComponent(zoomableViewParts.ZoomIn, props as never)
}

export interface ZoomableViewZoomInState {
  /** Whether the button does nothing. */
  disabled: boolean
}

export interface ZoomableViewZoomInProps
  extends
    PartProps<ZoomableViewZoomInState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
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
}

export namespace ZoomableViewZoomIn {
  export type State = ZoomableViewZoomInState
  export type Props = ZoomableViewZoomInProps
}

/**
 * Zooms out by `zoomStep`.
 * Renders a `<button>` element.
 */
export function ZoomableViewZoomOut(props: ZoomableViewZoomOutProps): JSX.Element {
  return createComponent(zoomableViewParts.ZoomOut, props as never)
}

export interface ZoomableViewZoomOutState {
  /** Whether the button does nothing. */
  disabled: boolean
}

export interface ZoomableViewZoomOutProps
  extends
    PartProps<ZoomableViewZoomOutState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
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
}

export namespace ZoomableViewZoomOut {
  export type State = ZoomableViewZoomOutState
  export type Props = ZoomableViewZoomOutProps
}

/**
 * Fits the content again.
 * Renders a `<button>` element.
 */
export function ZoomableViewReset(props: ZoomableViewResetProps): JSX.Element {
  return createComponent(zoomableViewParts.Reset, props as never)
}

export interface ZoomableViewResetState {
  /** Whether the button does nothing. */
  disabled: boolean
}

export interface ZoomableViewResetProps
  extends
    PartProps<ZoomableViewResetState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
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
}

export namespace ZoomableViewReset {
  export type State = ZoomableViewResetState
  export type Props = ZoomableViewResetProps
}

/**
 * Moves the view over a zoomed content in one direction, for those who cannot drag.
 * Renders a `<button>` element.
 */
export function ZoomableViewPan(props: ZoomableViewPanProps): JSX.Element {
  return createComponent(zoomableViewParts.Pan, props as never)
}

export interface ZoomableViewPanState {
  /** The way the button moves the view. */
  direction: ZoomableViewDirection
  /** Whether the button does nothing. */
  disabled: boolean
}

export interface ZoomableViewPanProps
  extends
    PartProps<ZoomableViewPanState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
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
}

export namespace ZoomableViewPan {
  export type State = ZoomableViewPanState
  export type Props = ZoomableViewPanProps
}

/**
 * The zoom as text, "200%" by default; its children replace it. A change is not announced from here.
 * Renders a `<span>` element.
 */
export function ZoomableViewValue(props: ZoomableViewValueProps): JSX.Element {
  const instance = useRootInstance(zoomableViewPrimitive, 'ZoomableView')
  const text = useSelect(instance, getZoomableViewValueText)
  // Read once: a JSX children getter creates its nodes on every read.
  const children = createMemo(() => props.children)
  const part = merge(omit(props, 'children'), {
    get children() {
      return children() === undefined ? text() : children()
    },
  })
  return usePart(instance, 'value', part as UsePartProps, 'span')
}

export interface ZoomableViewValueState {
  /** The zoom, `1` being the fitted size. */
  zoom: number
}

export interface ZoomableViewValueProps
  extends
    PartProps<ZoomableViewValueState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace ZoomableViewValue {
  export type State = ZoomableViewValueState
  export type Props = ZoomableViewValueProps
}
