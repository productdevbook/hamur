<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Calendar as CalendarPrimitive, type CalendarMonthProps } from '@hamur/ui-svelte/calendar'
  import { calendarPeriodClassName } from '../../styles/calendar.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CalendarMonthProps & {
    class?: ClassValue
  } = $props()
</script>

<CalendarPrimitive.Month
  bind:ref
  data-slot="calendar-month-label"
  class={cn(buttonVariants({ variant: 'ghost' }), calendarPeriodClassName, className)}
  {...restProps}
/>
