<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { YearPicker as YearPickerPrimitive } from '@hamur/ui-svelte/year-picker'
  import type { YearPickerSegmentProps } from '@hamur/ui-svelte/year-picker'
  import { yearPickerSegmentClassName } from '../../styles/year-picker.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: YearPickerSegmentProps & {
    class?: ClassValue
  } = $props()
</script>

<YearPickerPrimitive.Segment
  bind:ref
  data-slot="year-picker-segment"
  class={cn(yearPickerSegmentClassName, className)}
  {...restProps}
/>
