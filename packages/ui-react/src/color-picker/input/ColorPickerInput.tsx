'use client'
import type * as React from 'react'
import type { ColorFormat } from '@hamur/ui-core'
import { colorPickerInputPrimitive, colorPickerInputTags } from '@hamur/ui-dom/color-picker'
import type { BaseUIComponentProps } from '../../internals/types'
import { createParts } from '../../internals/primitive'
import { usePickerInstance } from '../utils/colorPickerParts'

const Parts = createParts(colorPickerInputPrimitive, colorPickerInputTags) as unknown as {
  Root: React.FC<Record<string, unknown>>
}

/**
 * A text input for the whole color in a format. The text is committed on Enter, on blur and on a
 * paste; empty text clears the color, and text that does not parse is restored on blur. Escape
 * restores edited text.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Color Picker](https://base-ui.com/react/components/color-picker)
 */
export const ColorPickerInput = function ColorPickerInput(componentProps: ColorPickerInput.Props) {
  const root = usePickerInstance()
  const named = componentProps['aria-label'] != null || componentProps['aria-labelledby'] != null
  return <Parts.Root {...(componentProps as object)} root={root} named={named} />
} as unknown as React.ForwardRefExoticComponent<
  Omit<ColorPickerInput.Props, 'ref'> & React.RefAttributes<HTMLInputElement>
>

export interface ColorPickerInputState {
  /**
   * Whether the text does not parse as a color.
   */
  invalid: boolean
  /**
   * Whether the input has focus.
   */
  focused: boolean
}

export interface ColorPickerInputProps extends BaseUIComponentProps<
  'input',
  ColorPickerInputState
> {
  /**
   * The format the input shows. The Root's by default.
   */
  format?: ColorFormat | undefined
}

export namespace ColorPickerInput {
  export type State = ColorPickerInputState
  export type Props = ColorPickerInputProps
}
