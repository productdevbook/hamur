<script lang="ts">
  import { YearRangeCalendar } from '#lib/components/ui/year-range-calendar/index.js'
</script>

<YearRangeCalendar
  aria-label="Seasons"
  today="2026-11-07"
  locale="en-US"
  defaultValue={{ start: '2022', end: '2025' }}
  class="rounded-lg border"
/>
