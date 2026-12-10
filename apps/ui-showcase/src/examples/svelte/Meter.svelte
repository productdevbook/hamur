<script lang="ts">
  import { Meter } from '@hamur/ui-svelte/meter'
  import { play } from '../play'

  let value = $state(24)
</script>

<div class="stack">
  <Meter.Root class="range" {value} {...play('Root')}>
    <div class="range-head">
      <Meter.Label {...play('Label')}>Storage used</Meter.Label>
      <Meter.Value class="muted" {...play('Value')} />
    </div>
    <Meter.Track class="range-track" {...play('Track')}>
      <Meter.Indicator class="range-fill" {...play('Indicator')} />
    </Meter.Track>
  </Meter.Root>
  <div class="row">
    <button type="button" class="button" onclick={() => (value = Math.max(0, value - 10))}>
      Free 10
    </button>
    <button type="button" class="button" onclick={() => (value = Math.min(100, value + 10))}>
      Use 10
    </button>
  </div>
</div>
