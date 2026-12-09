<script lang="ts">
  import { Toggle } from '@hamur/ui-svelte/toggle'
  import { play } from '../play'

  let pressed = $state(false)
</script>

<div class="stack">
  <div class="row">
    <Toggle class="toggle" aria-label="Bold" {...play('Toggle', { onPressedChange: (next: boolean) => (pressed = next) })}>
      Bold
    </Toggle>
    <Toggle class="toggle" aria-label="Italic" disabled {...play('Toggle')}>Italic</Toggle>
  </div>
  <p class="muted">Bold is {pressed ? 'on' : 'off'}</p>
</div>
