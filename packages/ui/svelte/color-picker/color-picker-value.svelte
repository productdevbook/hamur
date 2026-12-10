<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { ColorPicker as ColorPickerPrimitive, type ColorPickerValueProps } from '@hamur/ui-svelte/color-picker'
  import { colorPickerValueClassName } from '../../styles/color-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ColorPickerValueProps & { class?: ClassValue } = $props()
</script>

<ColorPickerPrimitive.Value
  bind:ref
  data-slot="color-picker-value"
  class={cn(colorPickerValueClassName, className)}
  {...restProps}
/>
