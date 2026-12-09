<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { ColorPicker as ColorPickerPrimitive, type ColorPickerPopupProps } from '@hamur/ui-svelte/color-picker'
  import { colorPickerPopupClassName } from '../../styles/color-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ColorPickerPopupProps & { class?: ClassValue } = $props()
</script>

<ColorPickerPrimitive.Popup
  bind:ref
  data-slot="color-picker-popup"
  class={cn(colorPickerPopupClassName, className)}
  {...restProps}
/>
