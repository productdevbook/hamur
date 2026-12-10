'use client'
import type * as React from 'react'
import type { ColorChannel } from '@hamur/ui-core'
import { colorPickerAreaPrimitive, colorPickerAreaTags } from '@hamur/ui-dom/color-picker'
import type { BaseUIComponentProps } from '../../internals/types'
import { createParts } from '../../internals/primitive'
import { usePickerInstance } from '../utils/colorPickerParts'

const Parts = createParts(colorPickerAreaPrimitive, colorPickerAreaTags) as unknown as {
  Root: React.FC<Record<string, unknown>>
}

/**
 * The two-dimensional surface of two channels (saturation by brightness by default). A press
 * sets both channels under the pointer and a drag continues outside it.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Color Picker](https://base-ui.com/react/components/color-picker)
 */
export const ColorPickerArea = function ColorPickerArea(componentProps: ColorPickerArea.Props) {
  const root = usePickerInstance()
  return <Parts.Root {...(componentProps as object)} root={root} />
} as unknown as React.ForwardRefExoticComponent<
  Omit<ColorPickerArea.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface ColorPickerAreaState {
  /**
   * Whether a pointer drags on the area.
   */
  dragging: boolean
  /**
   * Whether the color picker is disabled.
   */
  disabled: boolean
  /**
   * Whether the color picker is read-only.
   */
  readOnly: boolean
}

export interface ColorPickerAreaProps extends BaseUIComponentProps<'div', ColorPickerAreaState> {
  /**
   * The channel along the x axis. Saturation in `hsv` and `hsl`, chroma in `oklch` by default.
   */
  xChannel?: ColorChannel | undefined
  /**
   * The channel along the y axis. Brightness in `hsv`, lightness in `hsl` and `oklch` by default.
   */
  yChannel?: ColorChannel | undefined
  /**
   * The x channel's step for the arrow keys and the pointer. The channel's own by default.
   */
  xStep?: number | undefined
  /**
   * The y channel's step for the arrow keys and the pointer. The channel's own by default.
   */
  yStep?: number | undefined
  /**
   * The x channel's step with Shift. The channel's own by default.
   */
  xLargeStep?: number | undefined
  /**
   * The y channel's step with Shift and Page Up or Page Down. The channel's own by default.
   */
  yLargeStep?: number | undefined
}

export namespace ColorPickerArea {
  export type State = ColorPickerAreaState
  export type Props = ColorPickerAreaProps
}
