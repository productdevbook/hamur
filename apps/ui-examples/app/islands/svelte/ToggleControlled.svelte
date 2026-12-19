<script lang="ts">
  import { Toggle } from '@hamur/ui-svelte/toggle'
  import { play } from './_play'

  let muted = $state(false)
</script>

<div class="stack">
  <div class="row">
    <Toggle
      class="toggle"
      pressed={muted}
      {...play('Toggle', { onPressedChange: (next: boolean) => (muted = next) })}
    >
      Mute
    </Toggle>
    <button class="button" type="button" onclick={() => (muted = false)}>Unmute</button>
  </div>
  <p class="muted">Notifications are {muted ? 'muted' : 'on'}</p>
</div>
