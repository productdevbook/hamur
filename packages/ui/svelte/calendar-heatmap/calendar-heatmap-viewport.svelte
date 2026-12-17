<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { CalendarHeatmap as CalendarHeatmapPrimitive, type CalendarHeatmapViewportProps } from '@hamur/ui-svelte/calendar-heatmap'
  import { calendarHeatmapViewportClassName } from '../../styles/calendar-heatmap.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CalendarHeatmapViewportProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<CalendarHeatmapPrimitive.Viewport
  bind:ref
  data-slot="calendar-heatmap-viewport"
  class={cn(calendarHeatmapViewportClassName, className)}
  {...restProps}
/>
