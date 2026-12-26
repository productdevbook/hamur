<script lang="ts">
  import { WheelPicker as WheelPickerPrimitive } from '@hamur/ui-svelte/wheel-picker'
  import type { WheelPickerItemProps } from '@hamur/ui-svelte/wheel-picker'
  import { wheelPickerItemClassName } from '../../styles/wheel-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: WheelPickerItemProps & {
    ref?: HTMLDivElement | null
    class?: ClassValue
  } = $props()
</script>

<WheelPickerPrimitive.Item
  bind:ref
  data-slot="wheel-picker-item"
  class={cn(wheelPickerItemClassName, className)}
  {...restProps}
/>
