<script lang="ts">
  import { Form } from '../../../src/form'
  import { Field } from '../../../src/field'
  import { Switch } from '../../../src/switch'
</script>

<Form errors={{ email: 'Taken' }}>
  <Field.Root name="email">
    <Field.Label>Email</Field.Label>
    <Field.Control defaultValue="me@example.com" />
    <Field.Error />
  </Field.Root>
  <Field.Root name="news">
    <Field.Label>Newsletter</Field.Label>
    <Switch.Root defaultChecked>
      <Switch.Thumb />
    </Switch.Root>
  </Field.Root>
  <button type="submit">Submit</button>
</Form>
