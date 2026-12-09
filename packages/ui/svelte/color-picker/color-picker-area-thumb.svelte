<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { ColorPicker as ColorPickerPrimitive, type ColorPickerAreaThumbProps } from '@hamur/ui-svelte/color-picker'
  import { colorPickerAreaThumbClassName } from '../../styles/color-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ColorPickerAreaThumbProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['div'] | null } = $props()
</script>

<ColorPickerPrimitive.AreaThumb
  bind:ref
  data-slot="color-picker-area-thumb"
  class={cn(colorPickerAreaThumbClassName, className)}
  {...restProps}
/>
