import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import type { AnchorPositioningProps } from '../internals/popups/positionerProps'
import { scopedPart } from './context'
import type { ToastObject } from './types'

export interface ToastPositionerState {
  /** The side of the anchor the component is placed on. */
  side: string
  /** The alignment of the component relative to the anchor. */
  align: string
  /** Whether the anchor element is hidden. */
  anchorHidden: boolean
}

export interface ToastPositionerProps
  extends PartProps<ToastPositionerState>, Omit<AnchorPositioningProps, 'anchor'> {
  /** An element to position the toast against. */
  anchor?: Element | null | undefined
  /** The toast object associated with the positioner. */
  toast: ToastObject<any>
  [attribute: string]: any
}

/**
 * Positions the toast against the anchor.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toast](https://base-ui.com/react/components/toast)
 */
export function ToastPositioner(props: ToastPositionerProps): JSX.Element {
  return scopedPart(true, 'positioner', props, 'div')
}
