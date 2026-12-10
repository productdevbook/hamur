<script lang="ts">
  import { Checkbox } from '@hamur/ui-svelte/checkbox'
  import { play } from './_play'

  let accepted = $state(false)
</script>

<div class="stack">
  <label class="row">
    <Checkbox.Root class="checkbox" {...play('Root', { onCheckedChange: (next: boolean) => (accepted = next) })}>
      <Checkbox.Indicator class="checkbox-indicator" {...play('Indicator')}>✓</Checkbox.Indicator>
    </Checkbox.Root>
    Accept the terms
  </label>
  <label class="row">
    <Checkbox.Root class="checkbox" defaultChecked {...play('Root')}>
      <Checkbox.Indicator class="checkbox-indicator" {...play('Indicator')}>✓</Checkbox.Indicator>
    </Checkbox.Root>
    Send me updates
  </label>
  <label class="row">
    <Checkbox.Root class="checkbox" disabled {...play('Root')}>
      <Checkbox.Indicator class="checkbox-indicator" {...play('Indicator')}>✓</Checkbox.Indicator>
    </Checkbox.Root>
    Disabled
  </label>
  <p class="muted">The terms are {accepted ? 'accepted' : 'not accepted'}</p>
</div>
