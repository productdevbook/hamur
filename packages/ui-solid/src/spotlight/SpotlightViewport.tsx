import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './SpotlightRoot'
import type { SpotlightPopupState } from './SpotlightPopup'

export interface SpotlightViewportProps extends PartProps<SpotlightPopupState> {
  [attribute: string]: any
}

/**
 * A positioning container for the spotlight popup that can be made scrollable.
 * Renders a `<div>` element.
 */
export function SpotlightViewport(props: SpotlightViewportProps): JSX.Element {
  return createComponent(parts.Viewport, props as never)
}
