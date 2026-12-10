'use client'
import type * as React from 'react'
import { buttonPrimitive, buttonTags } from '@hamur/ui-core/button'
import { createParts } from '../internals/primitive'
import type { BaseUIComponentProps, NativeButtonProps } from '../internals/types'

/**
 * A button component that can be used to trigger actions.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Button](https://base-ui.com/react/components/button)
 */
export const Button = createParts(buttonPrimitive, buttonTags)
  .Root as unknown as React.ForwardRefExoticComponent<
  Omit<Button.Props, 'ref'> & React.RefAttributes<HTMLElement>
>

export interface ButtonState {
  /**
   * Whether the button should ignore user interaction.
   */
  disabled: boolean
}

export interface ButtonProps
  extends NativeButtonProps, BaseUIComponentProps<'button', ButtonState> {
  /**
   * Whether the button should be focusable when disabled.
   * @default false
   */
  focusableWhenDisabled?: boolean | undefined
}

export namespace Button {
  export type State = ButtonState
  export type Props = ButtonProps
}
