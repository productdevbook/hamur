<script lang="ts">
  import type { Snippet } from 'svelte'
  import { calendarHeatmapStatus } from '@hamur/ui-dom/calendar-heatmap'
  import Part from '../internals/Part.svelte'
  import { usePart, useSelect } from '../internals/primitive.svelte'
  import { useCalendarHeatmapInstance } from './calendarHeatmapParts.svelte'

  let { children }: { children?: Snippet | undefined } = $props()
  const status = useSelect(useCalendarHeatmapInstance(), calendarHeatmapStatus)
  const statusPart = usePart(
    'calendar-heatmap',
    'status',
    () => ({}),
    () => ({ children: statusText }),
    { presence: false },
  )
</script>

{#snippet statusText()}{status.value}{/snippet}

{@render children?.()}<Part part={statusPart} tag="span" />
