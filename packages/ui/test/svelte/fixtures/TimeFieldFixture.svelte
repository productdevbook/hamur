<script lang="ts">
  import { TimeField, TimeFieldClear, TimeFieldInput } from '../../../svelte/time-field'

  let { class: className }: { class?: string } = $props()
</script>

<TimeField aria-label="When" class={className} locale="en-US" today="2026-11-07" hourCycle={12}>
  <TimeFieldInput />
  <TimeFieldClear />
</TimeField>
