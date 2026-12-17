<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { CalendarHeatmap as CalendarHeatmapPrimitive, type CalendarHeatmapCornerCellProps } from '@hamur/ui-svelte/calendar-heatmap'
  import { calendarHeatmapCornerCellClassName } from '../../styles/calendar-heatmap.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CalendarHeatmapCornerCellProps & {
    ref?: HTMLElementTagNameMap['td'] | null
    class?: ClassValue
  } = $props()
</script>

<CalendarHeatmapPrimitive.CornerCell
  bind:ref
  data-slot="calendar-heatmap-corner-cell"
  class={cn(calendarHeatmapCornerCellClassName, className)}
  {...restProps}
/>
