<script lang="ts">
  import { Field } from '../../src/field'
  import { Form } from '../../src/form'
  import { OTPField } from '../../src/otp-field'

  let {
    variant = 'plain',
    root = {},
    input = {},
    field = {},
    onFormSubmit,
  }: Record<string, any> = $props()
</script>

{#snippet slots()}
  {#each [0, 1, 2, 3] as key (key)}
    <OTPField.Input data-testid={`input-${key}`} {...input} />
    {#if key === 1}<OTPField.Separator data-testid="separator" />{/if}
  {/each}
{/snippet}

{#if variant === 'plain'}
  <OTPField.Root data-testid="root" length={4} {...root}>{@render slots()}</OTPField.Root>
{:else if variant === 'field'}
  <Field.Root name="code" {...field}>
    <Field.Label data-testid="label">Code</Field.Label>
    <OTPField.Root data-testid="root" length={4} {...root}>{@render slots()}</OTPField.Root>
    <Field.Description data-testid="description">Six digits</Field.Description>
  </Field.Root>
{:else if variant === 'form'}
  <Form {onFormSubmit}>
    <Field.Root name="code">
      <OTPField.Root data-testid="root" length={4} {...root}>{@render slots()}</OTPField.Root>
    </Field.Root>
    <button type="submit" data-testid="submit">Send</button>
  </Form>
{/if}
