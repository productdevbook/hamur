import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './PreviewCardRoot'

export interface PreviewCardArrowState {
  open: boolean
  side: string
  align: string
  uncentered: boolean
}

export interface PreviewCardArrowProps extends PartProps<PreviewCardArrowState> {
  [attribute: string]: any
}

/**
 * Displays an element positioned against the preview card anchor.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Preview Card](https://base-ui.com/react/components/preview-card)
 */
export function PreviewCardArrow(props: PreviewCardArrowProps): JSX.Element {
  return createComponent(parts.Arrow, props as never)
}
