<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { ColorPicker as ColorPickerPrimitive, type ColorPickerChannelInputProps } from '@hamur/ui-svelte/color-picker'
  import { colorPickerChannelInputClassName } from '../../styles/color-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ColorPickerChannelInputProps & { class?: ClassValue } = $props()
</script>

<ColorPickerPrimitive.ChannelInput
  bind:ref
  data-slot="color-picker-channel-input"
  class={cn(colorPickerChannelInputClassName, className)}
  {...restProps}
/>
