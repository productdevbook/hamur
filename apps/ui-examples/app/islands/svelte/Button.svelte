<script lang="ts">
  import { Button } from '@hamur/ui-svelte/button'
  import { play } from './_play'

  let count = $state(0)
</script>

<div class="stack">
  <div class="row">
    <Button class="button" onclick={() => count++} {...play('Button')}>Save changes</Button>
    <Button class="button" disabled {...play('Button')}>Disabled</Button>
    <Button class="button" disabled focusableWhenDisabled {...play('Button')}>Focusable</Button>
  </div>
  <p class="muted">Saved {count} times</p>
</div>
