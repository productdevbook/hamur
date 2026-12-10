<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { MaskedInput } from '@hamur/ui-svelte/masked-input'
  import { play } from '../play'

  const tokens = {
    A: { pattern: /[A-Z0-9]/, transform: (char: string) => char.toUpperCase() },
  }
</script>

<Field.Root name="gift-card" class="field">
  <Field.Label>Gift card code</Field.Label>
  <MaskedInput.Root class="masked-input" mask="AAAA-AAAA-AAAA" {tokens} overwrite {...play('Root')}>
    <MaskedInput.Input class="input masked-input-input" autocomplete="off" {...play('Input')} />
    <MaskedInput.Guide class="masked-input-guide" {...play('Guide')} />
  </MaskedInput.Root>
  <Field.Description class="muted">
    12 letters or digits, on the back of the card. Typing replaces the character after the cursor.
  </Field.Description>
</Field.Root>
