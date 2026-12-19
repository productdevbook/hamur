<script lang="ts">
  import { Separator } from '@hamur/ui-svelte/separator'
  import { play } from './_play'
</script>

<div class="stack">
  <button type="button" class="button">Sign in with a passkey</button>
  <div class="separator-or">
    <Separator class="separator" {...play('Separator')} />
    <span class="muted">or</span>
    <Separator class="separator" {...play('Separator')} />
  </div>
  <button type="button" class="button">Send a sign-in link</button>
</div>
