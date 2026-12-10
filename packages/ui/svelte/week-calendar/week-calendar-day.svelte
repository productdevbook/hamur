<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    WeekCalendar as WeekCalendarPrimitive,
    type WeekCalendarDayProps,
  } from '@hamur/ui-svelte/week-calendar'
  import { weekCalendarDayClassName } from '../../styles/week-calendar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: WeekCalendarDayProps & {
    class?: ClassValue
  } = $props()
</script>

<WeekCalendarPrimitive.Day
  bind:ref
  data-slot="week-calendar-day"
  class={cn(weekCalendarDayClassName, className)}
  {...restProps}
/>
