<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { MonthCalendar as MonthCalendarPrimitive, type MonthCalendarYearProps } from '@hamur/ui-svelte/month-calendar'
  import { monthCalendarPeriodClassName } from '../../styles/month-calendar.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MonthCalendarYearProps & {
    class?: ClassValue
  } = $props()
</script>

<MonthCalendarPrimitive.Year
  bind:ref
  data-slot="month-calendar-year"
  class={cn(buttonVariants({ variant: 'ghost' }), monthCalendarPeriodClassName, className)}
  {...restProps}
/>
