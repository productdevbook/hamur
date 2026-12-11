<script lang="ts">
  import { Input } from '@hamur/ui-svelte/input'
  import { play } from './_play'

  let value = $state('')
</script>

<div class="stack">
  <Input
    class="input"
    aria-label="Name"
    placeholder="Your name" {...play('Input', { onValueChange: (next: string) => (value = next) })}
  />
  <Input class="input" aria-label="Disabled" placeholder="Disabled" disabled {...play('Input')} />
  <p class="muted">You typed: {value}</p>
</div>
