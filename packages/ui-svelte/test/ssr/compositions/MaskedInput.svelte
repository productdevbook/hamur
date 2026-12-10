<script lang="ts">
  import { Field } from '../../../src/field'
  import { MaskedInput } from '../../../src/masked-input'
</script>

<Field.Root>
  <Field.Label>Phone number</Field.Label>
  <MaskedInput.Root name="phone" mask="(999) 999-9999" defaultValue="555123">
    <MaskedInput.Input autoComplete="tel-national" />
    <MaskedInput.Guide />
  </MaskedInput.Root>
  <Field.Description>10-digit phone number</Field.Description>
</Field.Root>
<MaskedInput.Root name="code" mask="999 999" formValue="formatted">
  <MaskedInput.Input aria-label="Code" />
  <MaskedInput.Guide />
</MaskedInput.Root>
<p>after</p>
