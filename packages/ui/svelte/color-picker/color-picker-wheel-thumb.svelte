<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { ColorPicker as ColorPickerPrimitive, type ColorPickerWheelThumbProps } from '@hamur/ui-svelte/color-picker'
  import { colorPickerWheelThumbClassName } from '../../styles/color-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ColorPickerWheelThumbProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['div'] | null } = $props()
</script>

<ColorPickerPrimitive.WheelThumb
  bind:ref
  data-slot="color-picker-wheel-thumb"
  class={cn(colorPickerWheelThumbClassName, className)}
  {...restProps}
/>
