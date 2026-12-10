import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './PreviewCardRoot'

export interface PreviewCardBackdropState {
  open: boolean
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface PreviewCardBackdropProps extends PartProps<PreviewCardBackdropState> {
  [attribute: string]: any
}

/**
 * An overlay displayed beneath the popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Preview Card](https://base-ui.com/react/components/preview-card)
 */
export function PreviewCardBackdrop(props: PreviewCardBackdropProps): JSX.Element {
  return createComponent(parts.Backdrop, props as never)
}
