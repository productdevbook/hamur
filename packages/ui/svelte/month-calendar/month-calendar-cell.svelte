<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { MonthCalendar as MonthCalendarPrimitive, type MonthCalendarCellProps } from '@hamur/ui-svelte/month-calendar'
  import { monthCalendarCellClassName } from '../../styles/month-calendar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MonthCalendarCellProps & {
    class?: ClassValue
  } = $props()
</script>

<MonthCalendarPrimitive.Cell bind:ref data-slot="month-calendar-cell" class={cn(monthCalendarCellClassName, className)} {...restProps} />
