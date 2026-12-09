<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    WeekCalendar as WeekCalendarPrimitive,
    type WeekCalendarRowProps,
  } from '@hamur/ui-svelte/week-calendar'
  import { weekCalendarRowClassName } from '../../styles/week-calendar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: WeekCalendarRowProps & {
    class?: ClassValue
  } = $props()
</script>

<WeekCalendarPrimitive.Row
  bind:ref
  data-slot="week-calendar-row"
  class={cn(weekCalendarRowClassName, className)}
  {...restProps}
/>
