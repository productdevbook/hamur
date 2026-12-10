<script lang="ts">
  import {
    WeekCalendar as WeekCalendarPrimitive,
    type WeekCalendarGridBodyProps,
  } from '@hamur/ui-svelte/week-calendar'

  let { ref = $bindable(null), ...restProps }: WeekCalendarGridBodyProps = $props()
</script>

<WeekCalendarPrimitive.GridBody bind:ref data-slot="week-calendar-grid-body" {...restProps} />
