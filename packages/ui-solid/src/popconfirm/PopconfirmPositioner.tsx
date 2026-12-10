import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { AnchorPositioningProps, PartProps } from '../internals/primitive-popup'
import { parts } from './PopconfirmRoot'

export interface PopconfirmPositionerState {
  open: boolean
  side: string
  align: string
  anchorHidden: boolean
  instant: string | undefined
}

export interface PopconfirmPositionerProps
  extends PartProps<PopconfirmPositionerState>, AnchorPositioningProps {
  [attribute: string]: any
}

/**
 * Positions the popconfirm against the trigger.
 * Renders a `<div>` element.
 */
export function PopconfirmPositioner(props: PopconfirmPositionerProps): JSX.Element {
  return createComponent(parts.Positioner, props as never)
}
