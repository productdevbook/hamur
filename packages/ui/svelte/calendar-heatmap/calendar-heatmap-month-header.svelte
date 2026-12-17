<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { CalendarHeatmap as CalendarHeatmapPrimitive, type CalendarHeatmapMonthHeaderProps } from '@hamur/ui-svelte/calendar-heatmap'
  import { calendarHeatmapMonthHeaderClassName } from '../../styles/calendar-heatmap.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CalendarHeatmapMonthHeaderProps & {
    ref?: HTMLElementTagNameMap['th'] | null
    class?: ClassValue
  } = $props()
</script>

<CalendarHeatmapPrimitive.MonthHeader
  bind:ref
  data-slot="calendar-heatmap-month-header"
  class={cn(calendarHeatmapMonthHeaderClassName, className)}
  {...restProps}
/>
