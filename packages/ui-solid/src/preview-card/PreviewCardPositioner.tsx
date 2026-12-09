import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { AnchorPositioningProps, PartProps } from '../internals/primitive-popup'
import { parts } from './PreviewCardRoot'

export interface PreviewCardPositionerState {
  open: boolean
  side: string
  align: string
  anchorHidden: boolean
  instant: string | undefined
}

export interface PreviewCardPositionerProps
  extends PartProps<PreviewCardPositionerState>, AnchorPositioningProps {
  [attribute: string]: any
}

/**
 * Positions the popup against the trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Preview Card](https://base-ui.com/react/components/preview-card)
 */
export function PreviewCardPositioner(props: PreviewCardPositionerProps): JSX.Element {
  return createComponent(parts.Positioner, props as never)
}
