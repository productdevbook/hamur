<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { MonthCalendar as MonthCalendarPrimitive, type MonthCalendarHeadingProps } from '@hamur/ui-svelte/month-calendar'
  import { monthCalendarHeadingClassName } from '../../styles/month-calendar.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: MonthCalendarHeadingProps & {
    class?: ClassValue
  } = $props()
</script>

<MonthCalendarPrimitive.Heading bind:ref data-slot="month-calendar-heading" class={cn(monthCalendarHeadingClassName, className)} {...restProps} />
