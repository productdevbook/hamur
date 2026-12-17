<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { CalendarHeatmap as CalendarHeatmapPrimitive, type CalendarHeatmapLegendProps } from '@hamur/ui-svelte/calendar-heatmap'
  import { calendarHeatmapLegendClassName } from '../../styles/calendar-heatmap.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CalendarHeatmapLegendProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<CalendarHeatmapPrimitive.Legend
  bind:ref
  data-slot="calendar-heatmap-legend"
  class={cn(calendarHeatmapLegendClassName, className)}
  {...restProps}
/>
