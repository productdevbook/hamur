<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { ColorPicker as ColorPickerPrimitive, type ColorPickerChannelSliderThumbProps } from '@hamur/ui-svelte/color-picker'
  import { colorPickerChannelSliderThumbClassName } from '../../styles/color-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ColorPickerChannelSliderThumbProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['div'] | null } = $props()
</script>

<ColorPickerPrimitive.ChannelSliderThumb
  bind:ref
  data-slot="color-picker-channel-slider-thumb"
  class={cn(colorPickerChannelSliderThumbClassName, className)}
  {...restProps}
/>
