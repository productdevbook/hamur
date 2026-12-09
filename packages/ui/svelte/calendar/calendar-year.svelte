<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { Calendar as CalendarPrimitive, type CalendarYearProps } from '@hamur/ui-svelte/calendar'
  import { calendarPeriodClassName } from '../../styles/calendar.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CalendarYearProps & {
    class?: ClassValue
  } = $props()
</script>

<CalendarPrimitive.Year
  bind:ref
  data-slot="calendar-year-label"
  class={cn(buttonVariants({ variant: 'ghost' }), calendarPeriodClassName, className)}
  {...restProps}
/>
