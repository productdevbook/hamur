'use client'

import { ColorSwatch as ColorSwatchPrimitive } from '@hamur/ui-react/color-swatch'
import { colorSwatchClassName } from '../styles/color-swatch.ts'
import { cn } from '../styles/utils.ts'

// No shadcn item: one name per Base UI part (BN-331, question 10).
function ColorSwatch({ className, ...props }: ColorSwatchPrimitive.Root.Props) {
  return (
    <ColorSwatchPrimitive.Root
      data-slot="color-swatch"
      className={cn(colorSwatchClassName, className)}
      {...props}
    />
  )
}

export { ColorSwatch }
