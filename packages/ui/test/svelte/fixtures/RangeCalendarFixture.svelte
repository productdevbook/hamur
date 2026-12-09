<script lang="ts">
  import { RangeCalendar } from '../../../svelte/range-calendar'

  let props: Record<string, unknown> = $props()
</script>

<RangeCalendar today="2026-11-07" locale="en-US" aria-label="Stay" {...props} />
