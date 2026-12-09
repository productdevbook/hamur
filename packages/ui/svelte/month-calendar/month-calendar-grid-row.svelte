<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { MonthCalendar as MonthCalendarPrimitive, type MonthCalendarGridRowProps } from '@hamur/ui-svelte/month-calendar'
  import { monthCalendarRowClassName } from '../../styles/month-calendar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MonthCalendarGridRowProps & {
    class?: ClassValue
  } = $props()
</script>

<MonthCalendarPrimitive.GridRow bind:ref data-slot="month-calendar-grid-row" class={cn(monthCalendarRowClassName, className)} {...restProps} />
