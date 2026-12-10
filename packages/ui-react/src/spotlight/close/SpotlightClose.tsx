'use client'
import type * as React from 'react'
import { spotlightPrimitive, spotlightTags } from '@hamur/ui-dom/spotlight'
import { popupParts } from '../../internals/primitive-popup'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/primitive-popup'

/**
 * A button that closes the spotlight.
 * Renders a `<button>` element.
 */
export const SpotlightClose = popupParts(spotlightPrimitive, spotlightTags, 'Spotlight')
  .Close as unknown as React.ForwardRefExoticComponent<
  Omit<SpotlightClose.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface SpotlightCloseProps
  extends NativeButtonProps, BaseUIComponentProps<'button', SpotlightCloseState> {}

export interface SpotlightCloseState {
  /**
   * Whether the button is currently disabled.
   */
  disabled: boolean
}

export namespace SpotlightClose {
  export type Props = SpotlightCloseProps
  export type State = SpotlightCloseState
}
