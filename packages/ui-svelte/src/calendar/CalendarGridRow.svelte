<script lang="ts" module>
  export type { CalendarGridRowProps } from './types'
</script>

<script lang="ts">
  import CalendarSection from './CalendarSection.svelte'
  import type { CalendarGridRowProps } from './types'

  /**
   * A row of a grid: a week, or the row of weekday names. Renders a `<tr>`.
   */
  let { ref = $bindable(null), ...rest }: CalendarGridRowProps = $props()
</script>

<CalendarSection name="calendar" slotName="gridRow" tag="tr" {...rest} bind:ref />
