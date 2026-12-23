import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { AnchorPositioningProps, PartProps } from '../internals/primitive-popup'
import { parts } from './TruncatedTextRoot'

export interface TruncatedTextPositionerState {
  open: boolean
  side: string
  align: string
  anchorHidden: boolean
  instant: string | undefined
}

export interface TruncatedTextPositionerProps
  extends PartProps<TruncatedTextPositionerState>, AnchorPositioningProps {
  [attribute: string]: any
}

/**
 * Positions the tooltip against the Text.
 * Renders a `<div>` element.
 */
export function TruncatedTextPositioner(props: TruncatedTextPositionerProps): JSX.Element {
  return createComponent(parts.Positioner, props as never)
}
