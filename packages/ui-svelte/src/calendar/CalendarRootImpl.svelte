<script lang="ts" module>
  export type { CalendarRootImplProps } from './types'
</script>

<script lang="ts">
  import CalendarRoot from './parts/CalendarRoot.svelte'
  import MonthCalendarRoot from '../month-calendar/parts/MonthCalendarRoot.svelte'
  import MonthRangeCalendarRoot from '../month-range-calendar/parts/MonthRangeCalendarRoot.svelte'
  import RangeCalendarRoot from '../range-calendar/parts/RangeCalendarRoot.svelte'
  import YearCalendarRoot from '../year-calendar/parts/YearCalendarRoot.svelte'
  import YearRangeCalendarRoot from '../year-range-calendar/parts/YearRangeCalendarRoot.svelte'
  import type { CalendarRootImplProps } from './types'

  const ROOTS = {
    day: [CalendarRoot, RangeCalendarRoot],
    month: [MonthCalendarRoot, MonthRangeCalendarRoot],
    year: [YearCalendarRoot, YearRangeCalendarRoot],
  } as const

  /**
   * The root of every calendar, which the pickers' calendars render: `mode` is `single`, `multiple`
   * or `range`, `unit` the unit of the value.
   */
  let { mode, unit = 'day', ref = $bindable(null), ...rest }: CalendarRootImplProps = $props()
  const Root = $derived<any>(ROOTS[unit][mode === 'range' ? 1 : 0])
</script>

<Root {...rest} {...mode === 'multiple' ? { multiple: true } : {}} bind:ref />
