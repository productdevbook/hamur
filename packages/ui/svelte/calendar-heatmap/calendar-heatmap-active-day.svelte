<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { CalendarHeatmap as CalendarHeatmapPrimitive, type CalendarHeatmapActiveDayProps } from '@hamur/ui-svelte/calendar-heatmap'
  import { calendarHeatmapActiveDayClassName } from '../../styles/calendar-heatmap.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CalendarHeatmapActiveDayProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<CalendarHeatmapPrimitive.ActiveDay
  bind:ref
  data-slot="calendar-heatmap-active-day"
  class={cn(calendarHeatmapActiveDayClassName, className)}
  {...restProps}
/>
