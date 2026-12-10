<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { ColorPicker as ColorPickerPrimitive, type ColorPickerRootProps } from '@hamur/ui-svelte/color-picker'
  import { colorPickerClassName } from '../../styles/color-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ColorPickerRootProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['div'] | null } = $props()
</script>

<ColorPickerPrimitive.Root
  bind:ref
  data-slot="color-picker"
  class={cn(colorPickerClassName, className)}
  {...restProps}
/>
