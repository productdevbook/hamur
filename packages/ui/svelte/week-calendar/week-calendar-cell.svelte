<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    WeekCalendar as WeekCalendarPrimitive,
    type WeekCalendarCellProps,
  } from '@hamur/ui-svelte/week-calendar'
  import { weekCalendarCellClassName } from '../../styles/week-calendar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: WeekCalendarCellProps & {
    class?: ClassValue
  } = $props()
</script>

<WeekCalendarPrimitive.Cell
  bind:ref
  data-slot="week-calendar-cell"
  class={cn(weekCalendarCellClassName, className)}
  {...restProps}
/>
