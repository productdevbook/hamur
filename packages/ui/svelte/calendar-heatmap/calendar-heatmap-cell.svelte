<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { CalendarHeatmap as CalendarHeatmapPrimitive, type CalendarHeatmapCellProps } from '@hamur/ui-svelte/calendar-heatmap'
  import { calendarHeatmapCellClassName } from '../../styles/calendar-heatmap.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CalendarHeatmapCellProps & {
    ref?: HTMLElementTagNameMap['td'] | null
    class?: ClassValue
  } = $props()
</script>

<CalendarHeatmapPrimitive.Cell
  bind:ref
  data-slot="calendar-heatmap-cell"
  class={cn(calendarHeatmapCellClassName, className)}
  {...restProps}
/>
