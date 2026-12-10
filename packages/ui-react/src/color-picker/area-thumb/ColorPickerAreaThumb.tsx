'use client'
import * as React from 'react'
import type { ColorChannel, WorkingColor } from '@hamur/ui-core'
import { colorPickerAreaPrimitive } from '@hamur/ui-dom/color-picker'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { ScopeInput } from '../utils/ScopeInput'
import { useScopeInstance } from '../utils/colorPickerParts'

/**
 * The thumb of the area, placed from the two channels without measuring. It holds two visually
 * hidden range inputs, one per axis, which are one Tab stop: the arrow keys move focus to the
 * input of the axis they change.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Color Picker](https://base-ui.com/react/components/color-picker)
 */
export const ColorPickerAreaThumb = function ColorPickerAreaThumb(
  componentProps: ColorPickerAreaThumb.Props,
) {
  const instance = useScopeInstance(colorPickerAreaPrimitive, 'ColorPickerArea', 'AreaThumb')
  const { getAriaValueText, children, ...rest } = componentProps
  const content = (
    <React.Fragment>
      {children}
      <ScopeInput instance={instance} slot="inputX" getAriaValueText={getAriaValueText} />
      <ScopeInput instance={instance} slot="inputY" getAriaValueText={getAriaValueText} />
    </React.Fragment>
  )
  return usePart(instance, 'thumb', { ...(rest as UsePartProps), children: content }, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<ColorPickerAreaThumb.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface ColorPickerAreaThumbState {
  /**
   * Whether a pointer drags on the area.
   */
  dragging: boolean
  /**
   * Whether one of the thumb's inputs has focus.
   */
  focused: boolean
  /**
   * Whether the position lies outside the gamut.
   */
  outOfGamut: boolean
}

export interface ColorPickerAreaThumbProps extends BaseUIComponentProps<
  'div',
  ColorPickerAreaThumbState
> {
  /**
   * Replaces the value text of each input: `channel` is the input's channel, `color` the working
   * color.
   */
  getAriaValueText?: ((channel: ColorChannel, color: WorkingColor) => string) | undefined
}

export namespace ColorPickerAreaThumb {
  export type State = ColorPickerAreaThumbState
  export type Props = ColorPickerAreaThumbProps
}
