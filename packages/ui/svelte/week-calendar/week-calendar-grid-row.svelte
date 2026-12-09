<script lang="ts">
  import {
    WeekCalendar as WeekCalendarPrimitive,
    type WeekCalendarGridRowProps,
  } from '@hamur/ui-svelte/week-calendar'

  let { ref = $bindable(null), ...restProps }: WeekCalendarGridRowProps = $props()
</script>

<WeekCalendarPrimitive.GridRow bind:ref data-slot="week-calendar-grid-row" {...restProps} />
