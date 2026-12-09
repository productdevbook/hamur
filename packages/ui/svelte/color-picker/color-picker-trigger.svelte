<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import {
    ColorPicker as ColorPickerPrimitive,
    type ColorPickerTriggerProps,
  } from '@hamur/ui-svelte/color-picker'
  import { colorPickerTriggerSwatchClassName } from '../../styles/color-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    children,
    ...restProps
  }: ColorPickerTriggerProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
  } = $props()
</script>

<ColorPickerPrimitive.Trigger
  bind:ref
  data-slot="color-picker-trigger"
  class={cn(buttonVariants({ variant }), className)}
  {...restProps}
>
  <span aria-hidden="true" class={colorPickerTriggerSwatchClassName}></span>
  {@render children?.()}
</ColorPickerPrimitive.Trigger>
