<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { YearCalendar as YearCalendarPrimitive, type YearCalendarCellProps } from '@hamur/ui-svelte/year-calendar'
  import { yearCalendarCellClassName } from '../../styles/year-calendar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: YearCalendarCellProps & {
    class?: ClassValue
  } = $props()
</script>

<YearCalendarPrimitive.Cell bind:ref data-slot="year-calendar-cell" class={cn(yearCalendarCellClassName, className)} {...restProps} />
