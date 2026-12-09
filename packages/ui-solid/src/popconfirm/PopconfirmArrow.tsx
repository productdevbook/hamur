import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './PopconfirmRoot'

export interface PopconfirmArrowState {
  open: boolean
  side: string
  align: string
  uncentered: boolean
}

export interface PopconfirmArrowProps extends PartProps<PopconfirmArrowState> {
  [attribute: string]: any
}

/**
 * Displays an element positioned against the popconfirm anchor.
 * Renders a `<div>` element.
 */
export function PopconfirmArrow(props: PopconfirmArrowProps): JSX.Element {
  return createComponent(parts.Arrow, props as never)
}
