<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { CalendarHeatmap as CalendarHeatmapPrimitive, type CalendarHeatmapLegendItemProps } from '@hamur/ui-svelte/calendar-heatmap'
  import { calendarHeatmapLegendItemClassName } from '../../styles/calendar-heatmap.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CalendarHeatmapLegendItemProps & {
    ref?: HTMLElementTagNameMap['span'] | null
    class?: ClassValue
  } = $props()
</script>

<CalendarHeatmapPrimitive.LegendItem
  bind:ref
  data-slot="calendar-heatmap-legend-item"
  class={cn(calendarHeatmapLegendItemClassName, className)}
  {...restProps}
/>
