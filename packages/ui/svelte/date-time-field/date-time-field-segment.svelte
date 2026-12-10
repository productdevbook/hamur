<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { DateTimeField as DateTimeFieldPrimitive } from '@hamur/ui-svelte/date-time-field'
  import type { DateFieldSegmentProps } from '@hamur/ui-svelte/date-field'
  import { dateTimeFieldSegmentClassName } from '../../styles/date-time-field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DateFieldSegmentProps & {
    class?: ClassValue
  } = $props()
</script>

<DateTimeFieldPrimitive.Segment
  bind:ref
  data-slot="date-time-field-segment"
  class={cn(dateTimeFieldSegmentClassName, className)}
  {...restProps}
/>
