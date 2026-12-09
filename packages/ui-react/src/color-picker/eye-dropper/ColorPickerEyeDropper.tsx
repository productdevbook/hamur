'use client'
import type * as React from 'react'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { getChildrenText } from '../utils/getChildrenText'
import { usePickerInstance } from '../utils/colorPickerParts'

/**
 * A button that picks a color from the screen with the browser's EyeDropper API, keeping the
 * current alpha. Where the browser lacks the API it stays focusable with `aria-disabled`.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Color Picker](https://base-ui.com/react/components/color-picker)
 */
export const ColorPickerEyeDropper = function ColorPickerEyeDropper(
  componentProps: ColorPickerEyeDropper.Props,
) {
  const instance = usePickerInstance()
  const named =
    componentProps['aria-label'] != null ||
    componentProps['aria-labelledby'] != null ||
    getChildrenText(componentProps.children).trim() !== ''
  return usePart(instance, 'eyeDropper', { ...(componentProps as UsePartProps), named }, 'button')
} as unknown as React.ForwardRefExoticComponent<
  Omit<ColorPickerEyeDropper.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface ColorPickerEyeDropperState {
  /**
   * Whether the browser lacks the EyeDropper API (also before hydration).
   */
  unsupported: boolean
  /**
   * Whether the eyedropper is open.
   */
  active: boolean
  /**
   * Whether the color picker is disabled.
   */
  disabled: boolean
}

export interface ColorPickerEyeDropperProps
  extends NativeButtonProps, BaseUIComponentProps<'button', ColorPickerEyeDropperState> {
  /**
   * Whether the button stays focusable when disabled or unsupported.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

export namespace ColorPickerEyeDropper {
  export type State = ColorPickerEyeDropperState
  export type Props = ColorPickerEyeDropperProps
}
