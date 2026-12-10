<script lang="ts">
  import { MonthCalendar as MonthCalendarPrimitive, type MonthCalendarGridBodyProps } from '@hamur/ui-svelte/month-calendar'

  let { ref = $bindable(null), ...restProps }: MonthCalendarGridBodyProps = $props()
</script>

<MonthCalendarPrimitive.GridBody bind:ref data-slot="month-calendar-grid-body" {...restProps} />
