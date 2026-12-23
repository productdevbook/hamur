import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import {
  getZoomableViewInstructionsText,
  zoomableViewPrimitive,
  zoomableViewTags,
} from '@hamur/ui-dom/zoomable-view'
import type { ZoomableViewActions } from '@hamur/ui-dom/zoomable-view'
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
import type { PartProps } from '../internals/Element'
import { followedBy } from '../internals/children'
import { createParts, usePart, useSelect } from '../internals/primitive'
import type { RootCapability, UsePartProps } from '../internals/primitive'
import type { RefInput } from '../internals/refs'
import { withProps } from '../internals/withProps'

const zoomableViewRoot: RootCapability = (instance, _options, props) => {
  const text = useSelect(instance, getZoomableViewInstructionsText)
  const instructions = usePart(
    instance,
    'instructions',
    {
      get children() {
        return text()
      },
    } as UsePartProps,
    'div',
  )
  const status = usePart(instance, 'status', {}, 'div')
  const last = [instructions, status]
  return {
    props: withProps(props, {
      children: { get: () => followedBy(props.children, last), enumerable: true },
    }),
  }
}

export const zoomableViewParts = createParts(
  zoomableViewPrimitive,
  zoomableViewTags,
  zoomableViewRoot,
)

export type { ZoomableViewDirection, ZoomableViewLabels, ZoomableViewOffset, ZoomableViewWheelZoom }
export type ZoomableViewRootActions = ZoomableViewActions
export type ZoomableViewZoomChangeEventReason = ZoomableViewZoomChangeReason
export type ZoomableViewPanChangeEventReason = ZoomableViewPanChangeReason
export type { ZoomableViewZoomChangeEventDetails, ZoomableViewPanChangeEventDetails }

/**
 * Groups the parts and holds the zoom.
 * Renders a `<div>` element, with the instructions and the status region as its last children.
 */
export function ZoomableViewRoot(props: ZoomableViewRootProps): JSX.Element {
  return createComponent(zoomableViewParts.Root, props as never)
}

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

export interface ZoomableViewRootProps
  extends
    PartProps<ZoomableViewRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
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
  actionsRef?: RefInput<ZoomableViewRootActions> | undefined
}

export namespace ZoomableViewRoot {
  export type State = ZoomableViewRootState
  export type Props = ZoomableViewRootProps
}
