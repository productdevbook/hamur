<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    WeekCalendar as WeekCalendarPrimitive,
    type WeekCalendarGridProps,
  } from '@hamur/ui-svelte/week-calendar'
  import { weekCalendarGridClassName } from '../../styles/week-calendar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: WeekCalendarGridProps & {
    class?: ClassValue
  } = $props()
</script>

<WeekCalendarPrimitive.Grid
  bind:ref
  data-slot="week-calendar-grid"
  class={cn(weekCalendarGridClassName, className)}
  {...restProps}
/>
