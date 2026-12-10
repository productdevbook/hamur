<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { ColorPicker as ColorPickerPrimitive, type ColorPickerInputProps } from '@hamur/ui-svelte/color-picker'
  import { colorPickerInputClassName } from '../../styles/color-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ColorPickerInputProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['input'] | null } = $props()
</script>

<ColorPickerPrimitive.Input
  bind:ref
  data-slot="color-picker-input"
  class={cn(colorPickerInputClassName, className)}
  {...restProps}
/>
