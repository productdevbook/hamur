<script lang="ts">
  import { Radio } from '../../src/radio'
  import { RadioGroup } from '../../src/radio-group'
  import { Field } from '../../src/field'
  import { Form } from '../../src/form'

  // Svelte has no portal for arbitrary content: an attachment moves the rendered elements.
  let {
    container,
    onFormSubmit,
  }: {
    container: HTMLElement
    onFormSubmit: (values: Record<string, unknown>) => void
  } = $props()

  function portal(node: HTMLElement) {
    container.append(node)
    return () => node.remove()
  }
</script>

<Form {onFormSubmit} data-testid="form">
  <Field.Root name="choice">
    <RadioGroup defaultValue="a">
      <div {@attach portal}><Radio.Root value="a" /></div>
    </RadioGroup>
  </Field.Root>
  <button type="submit">Submit</button>
</Form>
