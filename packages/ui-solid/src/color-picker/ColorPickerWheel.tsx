import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { colorPickerWheelPrimitive, colorPickerWheelTags } from '@hamur/ui-dom/color-picker'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'
import { scopeOf } from './context'

const parts = createParts(colorPickerWheelPrimitive, colorPickerWheelTags, undefined, scopeOf)

/**
 * A ring that sets the hue by the angle around its center: 0° at the top, clockwise, the same in
 * right-to-left layouts.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Color Picker](https://base-ui.com/react/components/color-picker)
 */

export function ColorPickerWheel(props: ColorPickerWheelProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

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

export interface ColorPickerWheelProps
  extends
    PartProps<ColorPickerWheelState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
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
