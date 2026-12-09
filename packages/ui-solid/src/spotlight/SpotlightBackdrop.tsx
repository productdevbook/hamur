import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './SpotlightRoot'

export interface SpotlightBackdropState {
  /** Whether the spotlight is currently open. */
  open: boolean
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface SpotlightBackdropProps extends PartProps<SpotlightBackdropState> {
  /**
   * Whether the backdrop is forced to render even when nested.
   * @default false
   */
  forceRender?: boolean | undefined
  [attribute: string]: any
}

/**
 * An overlay displayed beneath the spotlight.
 * Renders a `<div>` element.
 */
export function SpotlightBackdrop(props: SpotlightBackdropProps): JSX.Element {
  return createComponent(parts.Backdrop, props as never)
}
