<script lang="ts">
  import { LoadingOverlay } from '@hamur/ui-svelte/loading-overlay'
  import { play } from './_play'

  const ORDERS = [
    'Order 1041, two loaves of rye',
    'Order 1042, a box of cinnamon buns',
    'Order 1043, one sourdough',
    'Order 1044, a birthday cake',
    'Order 1045, six croissants',
    'Order 1046, a bag of coffee',
    'Order 1047, three baguettes',
    'Order 1048, a fruit tart',
    'Order 1049, a seed loaf',
    'Order 1050, two flat breads',
  ]

  let duration = $state(0)
  let count = $state(0)

  $effect(() => {
    if (!duration) return
    const timer = setTimeout(() => {
      duration = 0
      count++
    }, duration)
    return () => clearTimeout(timer)
  })
</script>

<div class="loading-overlay-demo">
  <div class="loading-overlay-scroller" role="region" aria-label="Orders" tabindex="0">
    <LoadingOverlay.Root class="loading-overlay" loading={duration > 0} {...play('Root')}>
      <LoadingOverlay.Content class="loading-overlay-content" {...play('Content')}>
        <div class="loading-overlay-buttons">
          <button type="button" class="button" onclick={() => (duration = 100)}>
            Quick refresh
          </button>
          <button type="button" class="button" onclick={() => (duration = 2000)}>
            Slow refresh
          </button>
        </div>
        <ul class="loading-overlay-orders">
          {#each ORDERS as order (order)}
              <li>{order}</li>
            {/each}
        </ul>
      </LoadingOverlay.Content>
      <LoadingOverlay.Overlay class="loading-overlay-veil-tall" {...play('Overlay')}>
        <span class="loading-overlay-pinned">
          <span class="loading-overlay-spinner" aria-hidden="true" />
          Refreshing
        </span>
      </LoadingOverlay.Overlay>
    </LoadingOverlay.Root>
  </div>
  <p class="loading-overlay-note">Refreshes finished: {count}</p>
</div>
