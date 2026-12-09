<script lang="ts">
  import { Field } from '@hamur/ui-svelte/field'
  import { MaskedInput } from '@hamur/ui-svelte/masked-input'
  import { play } from '../play'
</script>

<Field.Root name="phone" class="field">
  <Field.Label>Phone number</Field.Label>
  <MaskedInput.Root
    class="masked-input"
    mask="(999) 999-9999"
    defaultValue="2125550123"
    formatOnBlur
    {...play('Root')}
  >
    <MaskedInput.Input class="input masked-input-input" autocomplete="tel-national" {...play('Input')} />
    <MaskedInput.Guide class="masked-input-guide" {...play('Guide')} />
  </MaskedInput.Root>
  <Field.Description class="muted">
    10 digits. Type them without punctuation; the field adds it when you leave.
  </Field.Description>
</Field.Root>
