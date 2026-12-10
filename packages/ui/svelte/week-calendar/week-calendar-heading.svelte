<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import {
    WeekCalendar as WeekCalendarPrimitive,
    type WeekCalendarHeadingProps,
  } from '@hamur/ui-svelte/week-calendar'
  import { weekCalendarHeadingClassName } from '../../styles/week-calendar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: WeekCalendarHeadingProps & {
    class?: ClassValue
  } = $props()
</script>

<WeekCalendarPrimitive.Heading
  bind:ref
  data-slot="week-calendar-heading"
  class={cn(weekCalendarHeadingClassName, className)}
  {...restProps}
/>
