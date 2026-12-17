<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { CalendarHeatmap as CalendarHeatmapPrimitive, type CalendarHeatmapGridHeaderProps } from '@hamur/ui-svelte/calendar-heatmap'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CalendarHeatmapGridHeaderProps & {
    ref?: HTMLElementTagNameMap['thead'] | null
    class?: ClassValue
  } = $props()
</script>

<CalendarHeatmapPrimitive.GridHeader
  bind:ref
  data-slot="calendar-heatmap-grid-header"
  class={className}
  {...restProps}
/>
