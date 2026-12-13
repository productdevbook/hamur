<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { CalendarHeatmapActiveDay } from '@hamur/ui-core'
  import { getCalendarHeatmapActiveDayData } from '@hamur/ui-dom/calendar-heatmap'
  import { useSelect } from '../internals/primitive.svelte'
  import { useCalendarHeatmapInstance } from './calendarHeatmapParts.svelte'

  let { children }: { children?: Snippet<[day: CalendarHeatmapActiveDay | null]> | undefined } =
    $props()
  const day = useSelect(useCalendarHeatmapInstance(), getCalendarHeatmapActiveDayData)
</script>

{#if children}{@render children(day.value)}{:else}{day.value?.text ?? ''}{/if}
