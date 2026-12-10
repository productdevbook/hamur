'use client'
import type * as React from 'react'
import { colorSwatchPickerPrimitive } from '@hamur/ui-dom/color-swatch-picker'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'

/**
 * A preset color: a radio named by the color's description (or its `aria-label`), checked when
 * its color equals the value.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Color Swatch Picker](https://base-ui.com/react/components/color-swatch-picker)
 */
export const ColorSwatchPickerItem = function ColorSwatchPickerItem(
  props: ColorSwatchPickerItem.Props,
) {
  const instance = useRootInstance(instanceContext(colorSwatchPickerPrimitive), 'ColorSwatchPicker')
  return usePart(
    instance,
    'item',
    props as unknown as UsePartProps,
    props.nativeButton ? 'button' : 'span',
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<ColorSwatchPickerItem.Props, 'ref'> & React.RefAttributes<HTMLElement>
>

export interface ColorSwatchPickerItemState {
  /**
   * Whether the item's color is the value.
   */
  checked: boolean
  /**
   * Whether the item or the swatch picker is disabled.
   */
  disabled: boolean
}

export interface ColorSwatchPickerItemProps extends Omit<
  BaseUIComponentProps<'span', ColorSwatchPickerItemState>,
  'value'
> {
  /**
   * The item's color, any CSS color string.
   */
  value: string
  /**
   * Whether the item cannot be checked. Arrow keys skip it.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * @default false
   */
  nativeButton?: boolean | undefined
}

export namespace ColorSwatchPickerItem {
  export type State = ColorSwatchPickerItemState
  export type Props = ColorSwatchPickerItemProps
}
