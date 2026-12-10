'use client'

import { ColorSwatchPicker as ColorSwatchPickerPrimitive } from '@hamur/ui-react/color-swatch-picker'
import {
  colorSwatchPickerClassName,
  colorSwatchPickerItemClassName,
} from '../styles/color-swatch-picker.ts'
import { cn } from '../styles/utils.ts'

// No shadcn item: one name per Base UI part (BN-331, question 10).
function ColorSwatchPicker({ className, ...props }: ColorSwatchPickerPrimitive.Root.Props) {
  return (
    <ColorSwatchPickerPrimitive.Root
      data-slot="color-swatch-picker"
      className={cn(colorSwatchPickerClassName, className)}
      {...props}
    />
  )
}

function ColorSwatchPickerItem({ className, ...props }: ColorSwatchPickerPrimitive.Item.Props) {
  return (
    <ColorSwatchPickerPrimitive.Item
      data-slot="color-swatch-picker-item"
      className={cn(colorSwatchPickerItemClassName, className)}
      {...props}
    />
  )
}

export { ColorSwatchPicker, ColorSwatchPickerItem }
