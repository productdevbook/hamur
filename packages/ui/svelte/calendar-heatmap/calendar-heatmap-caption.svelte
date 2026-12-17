<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { CalendarHeatmap as CalendarHeatmapPrimitive, type CalendarHeatmapCaptionProps } from '@hamur/ui-svelte/calendar-heatmap'
  import { calendarHeatmapCaptionClassName } from '../../styles/calendar-heatmap.ts'
  import { cn } from '../../styles/utils.ts'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CalendarHeatmapCaptionProps & {
    ref?: HTMLElementTagNameMap['caption'] | null
    class?: ClassValue
  } = $props()
</script>

<CalendarHeatmapPrimitive.Caption
  bind:ref
  data-slot="calendar-heatmap-caption"
  class={cn(calendarHeatmapCaptionClassName, className)}
  {...restProps}
/>
