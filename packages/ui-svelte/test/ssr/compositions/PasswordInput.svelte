<script lang="ts">
  import { Field } from '../../../src/field'
  import { PasswordInput } from '../../../src/password-input'
</script>

<Field.Root name="password">
  <Field.Label>Password</Field.Label>
  <PasswordInput.Root>
    <PasswordInput.Input defaultValue="hunter2" />
    <PasswordInput.Toggle><PasswordInput.Indicator /></PasswordInput.Toggle>
  </PasswordInput.Root>
</Field.Root>
<PasswordInput.Root defaultVisible>
  <PasswordInput.Input id="new-password" autoComplete="new-password" />
  <PasswordInput.Toggle><PasswordInput.Indicator /></PasswordInput.Toggle>
</PasswordInput.Root>
<p>after</p>
