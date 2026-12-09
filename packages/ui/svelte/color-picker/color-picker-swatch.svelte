<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { ColorPicker as ColorPickerPrimitive, type ColorPickerSwatchProps } from '@hamur/ui-svelte/color-picker'
  import { colorPickerSwatchClassName } from '../../styles/color-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ColorPickerSwatchProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['div'] | null } = $props()
</script>

<ColorPickerPrimitive.Swatch
  bind:ref
  data-slot="color-picker-swatch"
  class={cn(colorPickerSwatchClassName, className)}
  {...restProps}
/>
