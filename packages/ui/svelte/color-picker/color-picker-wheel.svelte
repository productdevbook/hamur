<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { ColorPicker as ColorPickerPrimitive, type ColorPickerWheelProps } from '@hamur/ui-svelte/color-picker'
  import { colorPickerWheelClassName } from '../../styles/color-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ColorPickerWheelProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['div'] | null } = $props()
</script>

<ColorPickerPrimitive.Wheel
  bind:ref
  data-slot="color-picker-wheel"
  class={cn(colorPickerWheelClassName, className)}
  {...restProps}
/>
