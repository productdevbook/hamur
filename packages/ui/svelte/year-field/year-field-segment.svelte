<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { YearField as YearFieldPrimitive } from '@hamur/ui-svelte/year-field'
  import type { DateFieldSegmentProps } from '@hamur/ui-svelte/date-field'
  import { yearFieldSegmentClassName } from '../../styles/year-field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DateFieldSegmentProps & {
    class?: ClassValue
  } = $props()
</script>

<YearFieldPrimitive.Segment
  bind:ref
  data-slot="year-field-segment"
  class={cn(yearFieldSegmentClassName, className)}
  {...restProps}
/>
