'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { parts } from '../root/PasswordInputRoot'

/**
 * The icon inside the toggle, always mounted and hidden from assistive technology; swap an eye
 * and an eye-off with CSS on `data-visible`.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Password Input](https://base-ui.com/react/components/password-input)
 */
export const PasswordInputIndicator = parts.Indicator as unknown as React.ForwardRefExoticComponent<
  Omit<PasswordInputIndicator.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface PasswordInputIndicatorState {
  /**
   * Whether the password is shown as text.
   */
  visible: boolean
}

export interface PasswordInputIndicatorProps extends BaseUIComponentProps<
  'span',
  PasswordInputIndicatorState
> {}

export namespace PasswordInputIndicator {
  export type State = PasswordInputIndicatorState
  export type Props = PasswordInputIndicatorProps
}
