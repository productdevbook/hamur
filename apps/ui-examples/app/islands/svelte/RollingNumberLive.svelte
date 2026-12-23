<script lang="ts">
  import { RollingNumber } from '@hamur/ui-svelte/rolling-number'
  import { play } from './_play'

  const dollars: Intl.NumberFormatOptions = { style: 'currency', currency: 'USD' }
  const quotes = [184.2, 184.95, 184.6, 186.1, 199.99, 200.05, 198.4, 185.7]

  let running = $state(false)
  let tick = $state(0)

  $effect(() => {
    if (!running) return
    const timer = setInterval(() => (tick = (tick + 1) % quotes.length), 1500)
    return () => clearInterval(timer)
  })
</script>

<div class="rolling-number-demo">
  <p class="rolling-number-row">
    <span>Share price</span>
    <RollingNumber
      class="rolling-number rolling-number-large rolling-number-tinted"
      value={quotes[tick]}
      locale="en-US"
      format={dollars}
      {...play('RollingNumber')}
    />
  </p>
  <button type="button" class="button" onclick={() => (running = !running)}>
    {running ? 'Pause updates' : 'Start updates'}
  </button>
</div>
