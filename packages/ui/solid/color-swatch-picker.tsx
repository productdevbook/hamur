import { omit } from 'solid-js'
import { ColorSwatchPicker as ColorSwatchPickerPrimitive } from '@hamur/ui-solid/color-swatch-picker'
import type {
  ColorSwatchPickerItemProps,
  ColorSwatchPickerRootProps,
} from '@hamur/ui-solid/color-swatch-picker'
import {
  colorSwatchPickerClassName,
  colorSwatchPickerItemClassName,
} from '../styles/color-swatch-picker.ts'
import { cn } from '../styles/utils.ts'

// No shadcn item: one name per Base UI part (BN-331, question 10).
function ColorSwatchPicker(props: ColorSwatchPickerRootProps) {
  const rest = omit(props, 'class')
  return (
    <ColorSwatchPickerPrimitive.Root
      data-slot="color-swatch-picker"
      class={cn(colorSwatchPickerClassName, props.class)}
      {...rest}
    />
  )
}

function ColorSwatchPickerItem(props: ColorSwatchPickerItemProps) {
  const rest = omit(props, 'class')
  return (
    <ColorSwatchPickerPrimitive.Item
      data-slot="color-swatch-picker-item"
      class={cn(colorSwatchPickerItemClassName, props.class)}
      {...rest}
    />
  )
}

export { ColorSwatchPicker, ColorSwatchPickerItem }
