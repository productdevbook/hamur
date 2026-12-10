<script lang="ts" module>
  export type { CalendarGridBodyProps } from './types'
</script>

<script lang="ts">
  import CalendarSection from './CalendarSection.svelte'
  import type { CalendarGridBodyProps } from './types'

  /**
   * The body of a grid: the rows of weeks. Renders a `<tbody>`.
   */
  let { ref = $bindable(null), ...rest }: CalendarGridBodyProps = $props()
</script>

<CalendarSection name="calendar" slotName="gridBody" tag="tbody" {...rest} bind:ref />
