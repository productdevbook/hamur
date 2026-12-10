<script lang="ts">
  import { RangeCalendar } from '#lib/components/ui/range-calendar/index.js'
</script>

<RangeCalendar
  aria-label="Stay"
  defaultValue={{ start: '2026-11-10', end: '2026-11-13' }}
  today="2026-11-07"
  visibleMonths={2}
  class="rounded-lg border"
/>
