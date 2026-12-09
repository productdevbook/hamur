<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { ColorPicker as ColorPickerPrimitive, type ColorPickerAreaProps } from '@hamur/ui-svelte/color-picker'
  import { colorPickerAreaClassName } from '../../styles/color-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ColorPickerAreaProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['div'] | null } = $props()
</script>

<ColorPickerPrimitive.Area
  bind:ref
  data-slot="color-picker-area"
  class={cn(colorPickerAreaClassName, className)}
  {...restProps}
/>
