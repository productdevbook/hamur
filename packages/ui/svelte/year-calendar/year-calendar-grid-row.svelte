<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { YearCalendar as YearCalendarPrimitive, type YearCalendarGridRowProps } from '@hamur/ui-svelte/year-calendar'
  import { yearCalendarRowClassName } from '../../styles/year-calendar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: YearCalendarGridRowProps & {
    class?: ClassValue
  } = $props()
</script>

<YearCalendarPrimitive.GridRow bind:ref data-slot="year-calendar-grid-row" class={cn(yearCalendarRowClassName, className)} {...restProps} />
