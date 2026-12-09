<script lang="ts">
  import { Field } from '../../src/field'
  import { Form } from '../../src/form'
  import { NumberField } from '../../src/number-field'

  let {
    variant = 'plain',
    root = {},
    input = {},
    group = {},
    increment = {},
    decrement = {},
    scrub = {},
    field = {},
    onFormSubmit,
  }: Record<string, any> = $props()
</script>

{#if variant === 'plain'}
  <NumberField.Root data-testid="root" name="qty" {...root}>
    <NumberField.ScrubArea data-testid="scrub" {...scrub}>
      <NumberField.ScrubAreaCursor data-testid="cursor" />
    </NumberField.ScrubArea>
    <NumberField.Group data-testid="group" {...group}>
      <NumberField.Decrement data-testid="decrement" {...decrement}>-</NumberField.Decrement>
      <NumberField.Input data-testid="input" {...input} />
      <NumberField.Increment data-testid="increment" {...increment}>+</NumberField.Increment>
    </NumberField.Group>
  </NumberField.Root>
{:else if variant === 'render'}
  <NumberField.Root>
    <NumberField.Decrement data-testid="decrement" nativeButton={false} {...decrement}>
      {#snippet render(props, state)}<span {...props} data-seen={String(state.disabled)}></span>{/snippet}
      -
    </NumberField.Decrement>
    <NumberField.Input data-testid="input" {...input}>
      {#snippet render(props, state)}<input {...props} data-seen={String(state.scrubbing)} />{/snippet}
    </NumberField.Input>
  </NumberField.Root>
{:else if variant === 'field'}
  <Field.Root name="qty" {...field}>
    <Field.Label data-testid="label">Quantity</Field.Label>
    <NumberField.Root data-testid="root" {...root}>
      <NumberField.Input data-testid="input" />
    </NumberField.Root>
    <Field.Description data-testid="description">How many</Field.Description>
    <Field.Error data-testid="error" match="valueMissing" />
  </Field.Root>
{:else if variant === 'form'}
  <Form {onFormSubmit}>
    <Field.Root name="qty">
      <NumberField.Root data-testid="root" {...root}>
        <NumberField.Input data-testid="input" />
      </NumberField.Root>
    </Field.Root>
    <button type="submit" data-testid="submit">Send</button>
  </Form>
{/if}
