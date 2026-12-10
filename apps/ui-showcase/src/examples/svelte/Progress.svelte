<script lang="ts">
  import { Progress } from '@hamur/ui-svelte/progress'
  import { play } from '../play'

  let value = $state<number | null>(20)
</script>

<div class="stack">
  <Progress.Root class="range" {value} {...play('Root')}>
    <div class="range-head">
      <Progress.Label {...play('Label')}>Uploading</Progress.Label>
      <Progress.Value class="muted" {...play('Value')} />
    </div>
    <Progress.Track class="range-track" {...play('Track')}>
      <Progress.Indicator class="range-fill" {...play('Indicator')} />
    </Progress.Track>
  </Progress.Root>
  <div class="row">
    <button type="button" class="button" onclick={() => (value = Math.min(100, (value ?? 0) + 20))}>
      Add 20
    </button>
    <button type="button" class="button" onclick={() => (value = null)}>Indeterminate</button>
    <button type="button" class="button" onclick={() => (value = 20)}>Reset</button>
  </div>
</div>
