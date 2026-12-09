<script lang="ts">
  import { DateTimeField, DateTimeFieldClear, DateTimeFieldInput } from '../../../svelte/date-time-field'

  let { class: className }: { class?: string } = $props()
</script>

<DateTimeField aria-label="When" class={className} locale="en-US" today="2026-11-07" hourCycle={12}>
  <DateTimeFieldInput />
  <DateTimeFieldClear />
</DateTimeField>
