<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { MonthCalendar as MonthCalendarPrimitive, type MonthCalendarMonthProps } from '@hamur/ui-svelte/month-calendar'
  import { monthCalendarPeriodClassName } from '../../styles/month-calendar.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MonthCalendarMonthProps & {
    class?: ClassValue
  } = $props()
</script>

<MonthCalendarPrimitive.Month
  bind:ref
  data-slot="month-calendar-month"
  class={cn(buttonVariants({ variant: 'ghost' }), monthCalendarPeriodClassName, className)}
  {...restProps}
/>
