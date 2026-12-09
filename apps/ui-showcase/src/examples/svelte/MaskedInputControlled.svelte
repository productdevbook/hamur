<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { MaskedInput } from '@hamur/ui-svelte/masked-input'
  import { play } from '../play'

  const mask = '(999) 999-9999'
  let value = $state('212555')
  let change = $state('none yet')
  function onValueChange(next: string, details: { reason: string; complete: boolean }) {
    value = next
    change = `${details.reason}, ${details.complete ? 'complete' : 'incomplete'}`
  }
</script>

<div class="stack">
  <Field.Root name="phone" class="field">
    <Field.Label>Phone number</Field.Label>
    <MaskedInput.Root class="masked-input" {mask} {value} {...play('Root', { onValueChange })}>
      <MaskedInput.Input class="input masked-input-input" autocomplete="tel-national" {...play('Input')} />
      <MaskedInput.Guide class="masked-input-guide" {...play('Guide')} />
    </MaskedInput.Root>
    <Field.Description class="muted">10 digits, area code first.</Field.Description>
  </Field.Root>
  <div class="row">
    <button class="button" type="button" onclick={() => (value = '2125550123')}>Fill</button>
    <button class="button" type="button" onclick={() => (value = '')}>Clear</button>
  </div>
  <p class="muted masked-input-raw">Raw: {value || '(empty)'}</p>
  <p class="muted masked-input-formatted">
    Formatted: {MaskedInput.format(value, mask) || '(empty)'}
  </p>
  <p class="muted masked-input-change">Last change: {change}</p>
</div>
