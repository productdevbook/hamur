import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './PreviewCardRoot'

export interface PreviewCardViewportState {
  activationDirection: string | undefined
  transitioning: boolean
  instant: 'dismiss' | 'focus' | undefined
}

export interface PreviewCardViewportProps extends PartProps<PreviewCardViewportState> {
  [attribute: string]: any
}

/**
 * A viewport for displaying content transitions.
 * This component is only required if one popup can be opened by multiple triggers, its content
 * changes based on the trigger and switching between them is animated.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Preview Card](https://base-ui.com/react/components/preview-card)
 */
export function PreviewCardViewport(props: PreviewCardViewportProps): JSX.Element {
  return createComponent(parts.Viewport, props as never)
}
