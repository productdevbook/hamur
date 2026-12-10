<script lang="ts">
  import {
    WeekCalendar as WeekCalendarPrimitive,
    type WeekCalendarGridHeaderProps,
  } from '@hamur/ui-svelte/week-calendar'

  let { ref = $bindable(null), ...restProps }: WeekCalendarGridHeaderProps = $props()
</script>

<WeekCalendarPrimitive.GridHeader bind:ref data-slot="week-calendar-grid-header" {...restProps} />
