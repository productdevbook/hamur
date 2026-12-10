import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './PreviewCardRoot'

export interface PreviewCardPopupState {
  open: boolean
  side: string
  align: string
  instant: 'dismiss' | 'focus' | undefined
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface PreviewCardPopupProps extends PartProps<PreviewCardPopupState> {
  [attribute: string]: any
}

/**
 * A container for the preview card contents.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Preview Card](https://base-ui.com/react/components/preview-card)
 */
export function PreviewCardPopup(props: PreviewCardPopupProps): JSX.Element {
  return createComponent(parts.Popup, props as never)
}
