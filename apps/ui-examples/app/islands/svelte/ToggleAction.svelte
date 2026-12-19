<script lang="ts">
  import { Toggle } from '@hamur/ui-svelte/toggle'
  import { play } from './_play'

  const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
  let status = $state('Every second save fails, so you can see the toggle go back.')
  let error = $state('')
  let saves = 0

  function started() {
    error = ''
    status = 'Saving…'
  }
  async function save() {
    saves += 1
    const fails = saves % 2 === 0
    await wait(700)
    if (fails) throw new Error('offline')
    status = 'Saved'
  }
  function failed() {
    status = 'Not saved'
    error = 'Could not save. The toggle is back to its last saved state.'
  }
</script>

<div class="stack">
  <Toggle class="toggle" pressedChangeAction={save} onActionError={failed} {...play('Toggle', { onPressedChange: started })}>
    Follow
  </Toggle>
  <p class="muted" role="status">{status}</p>
  {#if error}
    <p class="error" role="alert">{error}</p>
  {/if}
</div>
