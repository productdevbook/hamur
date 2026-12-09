<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ColorSwatchPicker as ColorSwatchPickerPrimitive,
    type ColorSwatchPickerItemProps,
  } from '@hamur/ui-svelte/color-swatch-picker'
  import { colorSwatchPickerItemClassName } from '../../styles/color-swatch-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ColorSwatchPickerItemProps & { class?: ClassValue } = $props()
</script>

<ColorSwatchPickerPrimitive.Item
  bind:ref
  data-slot="color-swatch-picker-item"
  class={cn(colorSwatchPickerItemClassName, className)}
  {...restProps}
/>
