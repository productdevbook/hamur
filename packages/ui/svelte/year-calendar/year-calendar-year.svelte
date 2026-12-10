<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { YearCalendar as YearCalendarPrimitive, type YearCalendarYearProps } from '@hamur/ui-svelte/year-calendar'
  import { yearCalendarYearClassName } from '../../styles/year-calendar.ts'
  import { cn } from '../../styles/utils.ts'
  import { buttonVariants } from '../button'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: YearCalendarYearProps & {
    class?: ClassValue
  } = $props()
</script>

<YearCalendarPrimitive.Year
  bind:ref
  data-slot="year-calendar-year"
  class={cn(buttonVariants({ variant: 'ghost' }), yearCalendarYearClassName, className)}
  {...restProps}
/>
