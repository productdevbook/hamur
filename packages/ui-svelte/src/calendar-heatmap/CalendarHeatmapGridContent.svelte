<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { CalendarHeatmapLayout } from '@hamur/ui-core'
  import { getCalendarHeatmapGridData } from '@hamur/ui-dom/calendar-heatmap'
  import { useSelect } from '../internals/primitive.svelte'
  import { useCalendarHeatmapInstance } from './calendarHeatmapParts.svelte'

  let { children }: { children?: Snippet<[layout: CalendarHeatmapLayout]> | undefined } = $props()
  const layout = useSelect(useCalendarHeatmapInstance(), getCalendarHeatmapGridData)
</script>

{@render children?.(layout.value)}
