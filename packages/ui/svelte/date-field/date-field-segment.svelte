<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { DateField as DateFieldPrimitive } from '@hamur/ui-svelte/date-field'
  import type { DateFieldSegmentProps } from '@hamur/ui-svelte/date-field'
  import { dateFieldSegmentClassName } from '../../styles/date-field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DateFieldSegmentProps & {
    class?: ClassValue
  } = $props()
</script>

<DateFieldPrimitive.Segment
  bind:ref
  data-slot="date-field-segment"
  class={cn(dateFieldSegmentClassName, className)}
  {...restProps}
/>
