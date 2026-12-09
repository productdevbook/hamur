<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    WeekCalendar as WeekCalendarPrimitive,
    type WeekCalendarHeaderCellProps,
  } from '@hamur/ui-svelte/week-calendar'
  import { weekCalendarWeekdayClassName } from '../../styles/week-calendar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: WeekCalendarHeaderCellProps & {
    class?: ClassValue
  } = $props()
</script>

<WeekCalendarPrimitive.HeaderCell
  bind:ref
  data-slot="week-calendar-weekday"
  class={cn(weekCalendarWeekdayClassName, className)}
  {...restProps}
/>
