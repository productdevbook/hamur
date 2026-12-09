<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { MonthField as MonthFieldPrimitive } from '@hamur/ui-svelte/month-field'
  import type { DateFieldSegmentProps } from '@hamur/ui-svelte/date-field'
  import { monthFieldSegmentClassName } from '../../styles/month-field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DateFieldSegmentProps & {
    class?: ClassValue
  } = $props()
</script>

<MonthFieldPrimitive.Segment
  bind:ref
  data-slot="month-field-segment"
  class={cn(monthFieldSegmentClassName, className)}
  {...restProps}
/>
