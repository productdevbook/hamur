<script lang="ts">
  import { Presence } from '@hamur/ui-svelte/presence'
  import { play } from './_play'

  let present = $state(false)
</script>

<div class="stack">
  <div class="actions">
    <button class="button" type="button" aria-expanded={present} onclick={() => (present = !present)}>
      {present ? 'Hide panel' : 'Show panel'}
    </button>
  </div>
  <Presence class="presence-panel" {present} {...play('Presence')}>
    <p>Your changes are saved as a draft.</p>
  </Presence>
</div>
