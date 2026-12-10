import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/primitive-popup'
import { parts } from './SpotlightRoot'

export interface SpotlightCloseState {
  /** Whether the button is currently disabled. */
  disabled: boolean
}

export interface SpotlightCloseProps extends PartProps<SpotlightCloseState> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: any
}

/**
 * A button that closes the spotlight.
 * Renders a `<button>` element.
 */
export function SpotlightClose(props: SpotlightCloseProps): JSX.Element {
  return createComponent(parts.Close, props as never)
}
