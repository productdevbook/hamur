<script lang="ts">
  import type { VariantProps } from 'class-variance-authority'
  import type { ClassValue } from 'svelte/elements'
  import {
    ColorPicker as ColorPickerPrimitive,
    type ColorPickerCloseProps,
  } from '@hamur/ui-svelte/color-picker'
  import { colorPickerCloseClassName } from '../../styles/color-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    variant = 'outline',
    size = 'sm',
    children,
    ...restProps
  }: ColorPickerCloseProps & {
    class?: ClassValue
    variant?: VariantProps<typeof buttonVariants>['variant']
    size?: VariantProps<typeof buttonVariants>['size']
  } = $props()
</script>

<ColorPickerPrimitive.Close
  bind:ref
  data-slot="color-picker-close"
  class={cn(buttonVariants({ variant, size }), colorPickerCloseClassName, className)}
  {...restProps}
>
  {#if children}
    {@render children()}
  {:else}
    Done
  {/if}
</ColorPickerPrimitive.Close>
