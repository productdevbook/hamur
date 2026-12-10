<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ColorPicker as ColorPickerPrimitive,
    type ColorPickerPositionerProps,
  } from '@hamur/ui-svelte/color-picker'
  import { colorPickerPositionerClassName } from '../../styles/color-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    sideOffset = 4,
    ...restProps
  }: ColorPickerPositionerProps & { class?: ClassValue } = $props()
</script>

<ColorPickerPrimitive.Positioner
  bind:ref
  data-slot="color-picker-positioner"
  {sideOffset}
  class={cn(colorPickerPositionerClassName, className)}
  {...restProps}
/>
