<script lang="ts">
  import { YearCalendar as YearCalendarPrimitive, type YearCalendarGridBodyProps } from '@hamur/ui-svelte/year-calendar'

  let { ref = $bindable(null), ...restProps }: YearCalendarGridBodyProps = $props()
</script>

<YearCalendarPrimitive.GridBody bind:ref data-slot="year-calendar-grid-body" {...restProps} />
