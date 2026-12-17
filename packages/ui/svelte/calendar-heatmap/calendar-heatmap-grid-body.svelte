<script lang="ts">
  import type { ClassValue } from 'svelte/elements'
  import { CalendarHeatmap as CalendarHeatmapPrimitive, type CalendarHeatmapGridBodyProps } from '@hamur/ui-svelte/calendar-heatmap'

  let {
    ref = $bindable(null),
    class: className,
    ...restProps
  }: CalendarHeatmapGridBodyProps & {
    ref?: HTMLElementTagNameMap['tbody'] | null
    class?: ClassValue
  } = $props()
</script>

<CalendarHeatmapPrimitive.GridBody
  bind:ref
  data-slot="calendar-heatmap-grid-body"
  class={className}
  {...restProps}
/>
