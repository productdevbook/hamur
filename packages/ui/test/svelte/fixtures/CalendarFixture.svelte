<script lang="ts">
  import { Calendar } from '../../../svelte/calendar'

  let props: Record<string, unknown> = $props()
</script>

<Calendar today="2026-11-07" locale="en-US" aria-label="Delivery date" {...props} />
