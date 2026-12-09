import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './PasswordInputRoot'

/**
 * The icon inside the toggle, always mounted and hidden from assistive technology; swap an eye
 * and an eye-off with CSS on `data-visible`.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Password Input](https://base-ui.com/react/components/password-input)
 */
export function PasswordInputIndicator(props: PasswordInputIndicatorProps): JSX.Element {
  return createComponent(parts.Indicator, props as never)
}

export interface PasswordInputIndicatorState {
  /**
   * Whether the password is shown as text.
   */
  visible: boolean
}

export interface PasswordInputIndicatorProps
  extends
    PartProps<PasswordInputIndicatorState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace PasswordInputIndicator {
  export type State = PasswordInputIndicatorState
  export type Props = PasswordInputIndicatorProps
}
