<script lang="ts">
  import { Field } from '../../src/field'
  import { Form } from '../../src/form'
  import { Switch } from '../../src/switch'

  let {
    formProps = {},
    ...props
  }: { formProps?: Record<string, unknown>; [key: string]: unknown } = $props()
</script>

<Form data-testid="form" {...formProps} {...props}>
  <Field.Root name="email">
    <Field.Label data-testid="label">Email</Field.Label>
    <Field.Control data-testid="email" type="email" required />
    <Field.Description data-testid="description">We never share it</Field.Description>
    <Field.Error data-testid="error" match="valueMissing" />
  </Field.Root>
  <Field.Root name="terms">
    <Switch.Root required data-testid="terms">
      <Switch.Thumb />
    </Switch.Root>
    <Field.Error data-testid="terms-error" match="valueMissing" />
  </Field.Root>
  <button type="submit" data-testid="submit">Submit</button>
</Form>
