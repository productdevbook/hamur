<script lang="ts">
  import { RollingNumber } from '@hamur/ui-svelte/rolling-number'
  import { play } from './_play'

  const dollars: Intl.NumberFormatOptions = { style: 'currency', currency: 'USD' }
  let seats = $state(4)
</script>

<div class="rolling-number-demo">
  <div class="rolling-number-row">
    <button
      type="button"
      class="button"
      aria-label="Remove a seat"
      aria-disabled={seats === 1}
      onclick={() => (seats = Math.max(1, seats - 1))}
    >
      −
    </button>
    <span>
      <RollingNumber class="rolling-number" value={seats} locale="en-US" {...play('RollingNumber')} />
      {seats === 1 ? 'seat' : 'seats'}
    </span>
    <button type="button" class="button" aria-label="Add a seat" onclick={() => (seats += 1)}>+</button>
  </div>
  <p class="rolling-number-row">
    <span>Total per month</span>
    <RollingNumber
      class="rolling-number rolling-number-large"
      value={seats * 12.5}
      locale="en-US"
      format={dollars}
      announce
      {...play('RollingNumber')}
    />
  </p>
</div>
