<script lang="ts" module>
  export type { CalendarGridHeaderProps as WeekCalendarGridHeaderProps } from '../calendar/types'
</script>

<script lang="ts">
  import CalendarSection from '../calendar/CalendarSection.svelte'
  import type { CalendarGridHeaderProps as WeekCalendarGridHeaderProps } from '../calendar/types'

  /**
   * The header of a grid: put a `Calendar.GridRow` of `Calendar.HeaderCell` in it. Renders a `<thead>`.
   */
  let { ref = $bindable(null), ...rest }: WeekCalendarGridHeaderProps = $props()
</script>

<CalendarSection name="week-calendar" slotName="gridHeader" tag="thead" {...rest} bind:ref />
