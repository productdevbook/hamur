<script lang="ts">
  import type { Snippet } from 'svelte'
  import {
    getCalendarGridData,
    getCalendarMonthGridData,
    getCalendarYearGridData,
  } from '@hamur/ui-dom/calendar-primitive'
  import { useSelect } from '../internals/primitive.svelte'
  import { selectCalendarModel, useCalendarInstance } from './calendarParts.svelte'
  import { useCalendarGridContext } from './context'

  let {
    children,
    offset = 0,
  }: { children?: Snippet<[grid: any]> | undefined; offset?: number | undefined } = $props()
  const model = useSelect(useCalendarInstance(), selectCalendarModel)
  const unit = useCalendarGridContext().unit
  const data = $derived(
    unit === 'day'
      ? getCalendarGridData(model.value, offset)
      : unit === 'month'
        ? getCalendarMonthGridData(model.value, offset)
        : getCalendarYearGridData(model.value, offset),
  )
</script>

{@render children?.(data)}
