<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { CalendarHeatmap as CalendarHeatmapPrimitive, type CalendarHeatmapGridRowProps } from '@hamur/ui-svelte/calendar-heatmap'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CalendarHeatmapGridRowProps & {
    ref?: HTMLElementTagNameMap['tr'] | null
    class?: ClassValue
  } = $props()
</script>

<CalendarHeatmapPrimitive.GridRow
  bind:ref
  data-slot="calendar-heatmap-grid-row"
  class={className}
  {...restProps}
/>
