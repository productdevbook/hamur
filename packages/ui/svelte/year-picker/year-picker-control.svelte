<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { YearPicker as YearPickerPrimitive } from '@hamur/ui-svelte/year-picker'
  import type { YearPickerControlProps } from '@hamur/ui-svelte/year-picker'
  import { yearPickerControlClassName } from '../../styles/year-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: YearPickerControlProps & {
    class?: ClassValue
  } = $props()
</script>

<YearPickerPrimitive.Control
  bind:ref
  data-slot="year-picker-control"
  class={cn(yearPickerControlClassName, className)}
  {...restProps}
/>
