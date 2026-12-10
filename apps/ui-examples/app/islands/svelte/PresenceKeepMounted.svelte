<script lang="ts">
  import { Presence } from '@hamur/ui-svelte/presence'
  import { play } from './_play'

  let present = $state(false)
  let status = $state('No change yet')

  function onPresentChangeComplete(next: boolean) {
    status = next ? 'Shown, animation finished' : 'Hidden, animation finished'
  }
</script>

<div class="stack">
  <div class="actions">
    <button class="button" type="button" onclick={() => (present = !present)}>
      {present ? 'Hide panel' : 'Show panel'}
    </button>
  </div>
  <Presence
    class="presence-panel"
    {present}
    keepMounted
    {...play('Presence', { onPresentChangeComplete: onPresentChangeComplete })}
  >
    <p>Your changes are saved as a draft.</p>
  </Presence>
  <p class="muted">{status}</p>
</div>
