<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { DurationField as DurationFieldPrimitive } from '@hamur/ui-svelte/duration-field'
  import type { DateFieldSegmentProps } from '@hamur/ui-svelte/date-field'
  import { durationFieldSegmentClassName } from '../../styles/duration-field.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: DateFieldSegmentProps & {
    class?: ClassValue
  } = $props()
</script>

<DurationFieldPrimitive.Segment
  bind:ref
  data-slot="duration-field-segment"
  class={cn(durationFieldSegmentClassName, className)}
  {...restProps}
/>
