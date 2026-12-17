<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { CalendarHeatmap as CalendarHeatmapPrimitive, type CalendarHeatmapWeekdayHeaderProps } from '@hamur/ui-svelte/calendar-heatmap'
  import { calendarHeatmapWeekdayHeaderClassName } from '../../styles/calendar-heatmap.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CalendarHeatmapWeekdayHeaderProps & {
    ref?: HTMLElementTagNameMap['th'] | null
    class?: ClassValue
  } = $props()
</script>

<CalendarHeatmapPrimitive.WeekdayHeader
  bind:ref
  data-slot="calendar-heatmap-weekday-header"
  class={cn(calendarHeatmapWeekdayHeaderClassName, className)}
  {...restProps}
/>
