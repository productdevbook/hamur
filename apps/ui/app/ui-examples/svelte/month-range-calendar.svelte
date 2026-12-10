<script lang="ts">
  import { MonthRangeCalendar } from '#lib/components/ui/month-range-calendar/index.js'
</script>

<MonthRangeCalendar
  aria-label="Reporting period"
  today="2026-11-07"
  locale="en-US"
  defaultValue={{ start: '2026-04', end: '2026-06' }}
  class="rounded-lg border"
/>
