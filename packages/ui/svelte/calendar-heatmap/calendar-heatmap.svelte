<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { CalendarHeatmap as CalendarHeatmapPrimitive, type CalendarHeatmapRootProps } from '@hamur/ui-svelte/calendar-heatmap'
  import { calendarHeatmapClassName } from '../../styles/calendar-heatmap.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CalendarHeatmapRootProps & {
    ref?: HTMLElementTagNameMap['div'] | null
    class?: ClassValue
  } = $props()
</script>

<CalendarHeatmapPrimitive.Root
  bind:ref
  data-slot="calendar-heatmap"
  class={cn(calendarHeatmapClassName, className)}
  {...restProps}
/>
