<script lang="ts">
  import { Field } from '../../../src/field'
</script>

<Field.Root name="email">
  <Field.Label>Email</Field.Label>
  <Field.Control type="email" required placeholder="you@example.com" />
  <Field.Description>We never share it.</Field.Description>
  <Field.Error match="valueMissing">Required</Field.Error>
  <Field.Validity>
    {#snippet children(state)}
      <span>{String(state.validity.valid)}</span>
    {/snippet}
  </Field.Validity>
</Field.Root>
