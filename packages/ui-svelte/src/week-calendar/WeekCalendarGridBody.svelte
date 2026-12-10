<script lang="ts" module>
  export type { CalendarGridBodyProps as WeekCalendarGridBodyProps } from '../calendar/types'
</script>

<script lang="ts">
  import CalendarSection from '../calendar/CalendarSection.svelte'
  import type { CalendarGridBodyProps as WeekCalendarGridBodyProps } from '../calendar/types'

  /**
   * The body of a grid: the rows of weeks. Renders a `<tbody>`.
   */
  let { ref = $bindable(null), ...rest }: WeekCalendarGridBodyProps = $props()
</script>

<CalendarSection name="week-calendar" slotName="gridBody" tag="tbody" {...rest} bind:ref />
