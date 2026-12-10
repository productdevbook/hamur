'use client'
import type * as React from 'react'
import type { ColorFormat, WorkingColor } from '@hamur/ui-core'
import { getColorPickerValueText } from '@hamur/ui-dom/color-picker'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { usePickerInstance, usePickerModel } from '../utils/colorPickerParts'

/**
 * The color as text, in the Root's format or its own. It is plain text, not a live region.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Color Picker](https://base-ui.com/react/components/color-picker)
 */
export const ColorPickerValue = function ColorPickerValue(componentProps: ColorPickerValue.Props) {
  const instance = usePickerInstance()
  usePickerModel(instance)
  const { format, children, ...rest } = componentProps
  const { text, value, color } = getColorPickerValueText(instance, format)
  return usePart(
    instance,
    'value',
    {
      ...(rest as UsePartProps),
      format,
      children: typeof children === 'function' ? children(value, color) : (children ?? text),
    },
    'span',
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<ColorPickerValue.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface ColorPickerValueState {
  /**
   * Whether there is no color.
   */
  empty: boolean
}

export interface ColorPickerValueProps extends Omit<
  BaseUIComponentProps<'span', ColorPickerValueState>,
  'children'
> {
  /**
   * The format of the text. The Root's by default.
   */
  format?: ColorFormat | undefined
  /**
   * The content, or a function of the value in the format (`null` for no color) and the working
   * color.
   */
  children?:
    | React.ReactNode
    | ((value: string | null, color: WorkingColor) => React.ReactNode)
    | undefined
}

export namespace ColorPickerValue {
  export type State = ColorPickerValueState
  export type Props = ColorPickerValueProps
}
