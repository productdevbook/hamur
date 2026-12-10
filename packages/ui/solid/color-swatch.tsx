import { omit } from 'solid-js'
import { ColorSwatch as ColorSwatchPrimitive } from '@hamur/ui-solid/color-swatch'
import type { ColorSwatchRootProps } from '@hamur/ui-solid/color-swatch'
import { colorSwatchClassName } from '../styles/color-swatch.ts'
import { cn } from '../styles/utils.ts'

// No shadcn item: one name per Base UI part (BN-331, question 10).
function ColorSwatch(props: ColorSwatchRootProps) {
  const rest = omit(props, 'class')
  return (
    <ColorSwatchPrimitive.Root
      data-slot="color-swatch"
      class={cn(colorSwatchClassName, props.class)}
      {...rest}
    />
  )
}

export { ColorSwatch }
