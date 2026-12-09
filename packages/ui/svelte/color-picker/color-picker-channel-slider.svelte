<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { ColorPicker as ColorPickerPrimitive, type ColorPickerChannelSliderProps } from '@hamur/ui-svelte/color-picker'
  import { colorPickerChannelSliderClassName } from '../../styles/color-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: ColorPickerChannelSliderProps & { class?: ClassValue; ref?: HTMLElementTagNameMap['div'] | null } = $props()
</script>

<ColorPickerPrimitive.ChannelSlider
  bind:ref
  data-slot="color-picker-channel-slider"
  class={cn(colorPickerChannelSliderClassName, className)}
  {...restProps}
/>
