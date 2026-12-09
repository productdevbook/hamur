<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    WeekCalendar as WeekCalendarPrimitive,
    type WeekCalendarWeekNumberProps,
  } from '@hamur/ui-svelte/week-calendar'
  import { weekCalendarWeekNumberClassName } from '../../styles/week-calendar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: WeekCalendarWeekNumberProps & {
    class?: ClassValue
  } = $props()
</script>

<WeekCalendarPrimitive.WeekNumber
  bind:ref
  data-slot="week-calendar-week-number"
  class={cn(weekCalendarWeekNumberClassName, className)}
  {...restProps}
/>
