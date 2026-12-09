<script lang="ts" module>
  export type { CalendarGridHeaderProps } from './types'
</script>

<script lang="ts">
  import CalendarSection from './CalendarSection.svelte'
  import type { CalendarGridHeaderProps } from './types'

  /**
   * The header of a grid: put a `Calendar.GridRow` of `Calendar.HeaderCell` in it. Renders a `<thead>`.
   */
  let { ref = $bindable(null), ...rest }: CalendarGridHeaderProps = $props()
</script>

<CalendarSection name="calendar" slotName="gridHeader" tag="thead" {...rest} bind:ref />
