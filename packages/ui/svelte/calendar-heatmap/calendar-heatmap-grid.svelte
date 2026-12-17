<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { CalendarHeatmap as CalendarHeatmapPrimitive, type CalendarHeatmapGridProps } from '@hamur/ui-svelte/calendar-heatmap'
  import { calendarHeatmapGridClassName } from '../../styles/calendar-heatmap.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CalendarHeatmapGridProps & {
    ref?: HTMLElementTagNameMap['table'] | null
    class?: ClassValue
  } = $props()
</script>

<CalendarHeatmapPrimitive.Grid
  bind:ref
  data-slot="calendar-heatmap-grid"
  class={cn(calendarHeatmapGridClassName, className)}
  {...restProps}
/>
