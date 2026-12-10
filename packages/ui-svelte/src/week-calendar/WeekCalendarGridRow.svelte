<script lang="ts" module>
  export type { CalendarGridRowProps as WeekCalendarGridRowProps } from '../calendar/types'
</script>

<script lang="ts">
  import CalendarSection from '../calendar/CalendarSection.svelte'
  import type { CalendarGridRowProps as WeekCalendarGridRowProps } from '../calendar/types'

  /**
   * A row of a grid: a week, or the row of weekday names. Renders a `<tr>`.
   */
  let { ref = $bindable(null), ...rest }: WeekCalendarGridRowProps = $props()
</script>

<CalendarSection name="week-calendar" slotName="gridRow" tag="tr" {...rest} bind:ref />
