import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './TruncatedTextRoot'

export interface TruncatedTextArrowState {
  open: boolean
  side: string
  align: string
  uncentered: boolean
}

export interface TruncatedTextArrowProps extends PartProps<TruncatedTextArrowState> {
  [attribute: string]: any
}

/**
 * Displays an element positioned against the Text.
 * Renders a `<div>` element.
 */
export function TruncatedTextArrow(props: TruncatedTextArrowProps): JSX.Element {
  return createComponent(parts.Arrow, props as never)
}
