<script lang="ts">
  import type { Snippet } from 'svelte'
  import type { WeekCalendarGrid } from '@hamur/ui-core'
  import { getWeekCalendarGridData } from '@hamur/ui-dom/week-calendar'
  import { useSelect } from '../internals/primitive.svelte'
  import { selectWeekCalendarModel, useWeekCalendarInstance } from './weekCalendarParts.svelte'

  let { children }: { children?: Snippet<[grid: WeekCalendarGrid]> | undefined } = $props()
  const model = useSelect(useWeekCalendarInstance(), selectWeekCalendarModel)
  const data = $derived(getWeekCalendarGridData(model.value))
</script>

{@render children?.(data)}
