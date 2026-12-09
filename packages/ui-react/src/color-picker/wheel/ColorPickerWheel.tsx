'use client'
import type * as React from 'react'
import { colorPickerWheelPrimitive, colorPickerWheelTags } from '@hamur/ui-dom/color-picker'
import type { BaseUIComponentProps } from '../../internals/types'
import { createParts } from '../../internals/primitive'
import { usePickerInstance } from '../utils/colorPickerParts'

const Parts = createParts(colorPickerWheelPrimitive, colorPickerWheelTags) as unknown as {
  Root: React.FC<Record<string, unknown>>
}

/**
 * A ring that sets the hue by the angle around its center: 0° at the top, clockwise, the same in
 * right-to-left layouts.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Color Picker](https://base-ui.com/react/components/color-picker)
 */
export const ColorPickerWheel = function ColorPickerWheel(componentProps: ColorPickerWheel.Props) {
  const root = usePickerInstance()
  return <Parts.Root {...(componentProps as object)} root={root} />
} as unknown as React.ForwardRefExoticComponent<
  Omit<ColorPickerWheel.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface ColorPickerWheelState {
  /**
   * Whether a pointer drags on the wheel.
   */
  dragging: boolean
  /**
   * Whether the color picker is disabled.
   */
  disabled: boolean
}

export interface ColorPickerWheelProps extends BaseUIComponentProps<'div', ColorPickerWheelState> {
  /**
   * The hue step of the arrow keys and the pointer, in degrees.
   */
  step?: number | undefined
  /**
   * The hue step with Shift and Page Up or Page Down, in degrees.
   */
  largeStep?: number | undefined
}

export namespace ColorPickerWheel {
  export type State = ColorPickerWheelState
  export type Props = ColorPickerWheelProps
}
