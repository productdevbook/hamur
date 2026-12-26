<script lang="ts">
  import { WheelPicker as WheelPickerPrimitive } from '@hamur/ui-svelte/wheel-picker'
  import type { WheelPickerColumnProps } from '@hamur/ui-svelte/wheel-picker'
  import { wheelPickerColumnClassName } from '../../styles/wheel-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: WheelPickerColumnProps & {
    ref?: HTMLDivElement | null
    class?: ClassValue
  } = $props()
</script>

<WheelPickerPrimitive.Column
  bind:ref
  data-slot="wheel-picker-column"
  class={cn(wheelPickerColumnClassName, className)}
  {...restProps}
/>
