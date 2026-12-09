<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { TimeField as TimeFieldPrimitive } from '@hamur/ui-svelte/time-field'
  import type { DateFieldSegmentProps } from '@hamur/ui-svelte/date-field'
  import { timeFieldSegmentClassName } from '../../styles/time-field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DateFieldSegmentProps & {
    class?: ClassValue
  } = $props()
</script>

<TimeFieldPrimitive.Segment
  bind:ref
  data-slot="time-field-segment"
  class={cn(timeFieldSegmentClassName, className)}
  {...restProps}
/>
