<script lang="ts">
  import { WheelPicker as WheelPickerPrimitive } from '@hamur/ui-svelte/wheel-picker'
  import type { WheelPickerIndicatorProps } from '@hamur/ui-svelte/wheel-picker'
  import { wheelPickerIndicatorClassName } from '../../styles/wheel-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: WheelPickerIndicatorProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<WheelPickerPrimitive.Indicator
  bind:ref
  data-slot="wheel-picker-indicator"
  class={cn(wheelPickerIndicatorClassName, className)}
  {...restProps}
/>
