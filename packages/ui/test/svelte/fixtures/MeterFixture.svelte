<script lang="ts">
  import { Meter, MeterIndicator, MeterLabel, MeterTrack, MeterValue } from '../../../svelte/meter'

  // `label`: a label child; `value`: a value child; `parts`: the exported track and indicator.
  let {
    value,
    class: className,
    mode,
  }: { value: number; class?: string; mode: 'label' | 'value' | 'parts' } = $props()
</script>

<Meter {value} class={className}>
  {#if mode === 'label'}
    <MeterLabel>Storage</MeterLabel>
  {:else if mode === 'value'}
    <MeterValue />
  {:else}
    <MeterTrack class="mt-7">
      <MeterIndicator class="mt-7" />
    </MeterTrack>
  {/if}
</Meter>
