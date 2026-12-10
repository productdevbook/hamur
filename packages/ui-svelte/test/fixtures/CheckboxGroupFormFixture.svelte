<script lang="ts">
  import { Checkbox } from '../../src/checkbox'
  import { CheckboxGroup } from '../../src/checkbox-group'
  import { Field } from '../../src/field'
  import { Form } from '../../src/form'

  // Svelte has no portal for arbitrary content: an attachment moves the rendered elements.
  let {
    variant,
    container,
    onFormSubmit,
  }: {
    variant: 'checkbox' | 'group' | 'associated' | 'required' | 'other-form'
    container: HTMLElement
    onFormSubmit: (values: Record<string, unknown>) => void
  } = $props()

  function portal(node: HTMLElement) {
    container.append(node)
    return () => node.remove()
  }
</script>

{#if variant === 'checkbox'}
  <Form {onFormSubmit}>
    <Field.Root name="fruits">
      <CheckboxGroup defaultValue={['apple']}>
        <div {@attach portal}><Checkbox.Root value="apple" /></div>
      </CheckboxGroup>
    </Field.Root>
    <button type="submit">Submit</button>
  </Form>
{:else if variant === 'group'}
  <Form {onFormSubmit}>
    <div {@attach portal}>
      <Field.Root name="fruits">
        <CheckboxGroup defaultValue={['apple', 'banana']}>
          <Checkbox.Root value="apple" />
          <Checkbox.Root value="banana" disabled />
        </CheckboxGroup>
      </Field.Root>
    </div>
    <button type="submit">Submit</button>
  </Form>
{:else if variant === 'required'}
  <Form {onFormSubmit}>
    <Field.Root name="group">
      <CheckboxGroup defaultValue={[]}>
        <div {@attach portal}><Checkbox.Root value="portaled" required data-testid="portaled" /></div>
        <Checkbox.Root value="current" />
      </CheckboxGroup>
    </Field.Root>
    <button type="submit">Submit</button>
  </Form>
{:else if variant === 'other-form'}
  <Form {onFormSubmit}>
    <Field.Root name="group">
      <CheckboxGroup defaultValue={[]}>
        <div {@attach portal}><Checkbox.Root value="external" required /></div>
      </CheckboxGroup>
    </Field.Root>
    <button type="submit">Submit</button>
  </Form>
{:else}
  <Form id="current-form" {onFormSubmit}>
    <Field.Root name="fruits">
      <CheckboxGroup defaultValue={['apple']}>
        <div {@attach portal}><Checkbox.Root value="apple" form="current-form" /></div>
      </CheckboxGroup>
    </Field.Root>
    <button type="submit">Submit</button>
  </Form>
{/if}
