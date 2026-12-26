<script lang="ts">
  import { WheelPicker as WheelPickerPrimitive } from '@hamur/ui-svelte/wheel-picker'
  import type { WheelPickerColumnLabelProps } from '@hamur/ui-svelte/wheel-picker'
  import { wheelPickerColumnLabelClassName } from '../../styles/wheel-picker.ts'
  import { cn } from '../../styles/utils.ts'
  import type { ClassValue } from 'svelte/elements'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps,
  }: WheelPickerColumnLabelProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<WheelPickerPrimitive.ColumnLabel
  bind:ref
  data-slot="wheel-picker-column-label"
  class={cn(wheelPickerColumnLabelClassName, className)}
  {...restProps}
/>
