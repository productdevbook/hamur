<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    ColorSwatchPicker as ColorSwatchPickerPrimitive,
    type ColorSwatchPickerRootProps,
  } from '@hamur/ui-svelte/color-swatch-picker'
  import { colorSwatchPickerClassName } from '../../styles/color-swatch-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ColorSwatchPickerRootProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['div'] | null } = $props()
</script>

<ColorSwatchPickerPrimitive.Root
  bind:ref
  data-slot="color-swatch-picker"
  class={cn(colorSwatchPickerClassName, className)}
  {...restProps}
/>
