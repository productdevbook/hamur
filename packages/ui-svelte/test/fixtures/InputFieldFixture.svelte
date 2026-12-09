<script lang="ts">
  import { Field } from '../../src/field'
  import { Form } from '../../src/form'
  import { Input } from '../../src/input'

  let {
    label = true,
    description = false,
    disabled = undefined,
    name = undefined,
    validate = undefined,
    validationMode = undefined,
    onFormSubmit = undefined,
    form = false,
    ...rest
  }: {
    label?: boolean
    description?: boolean
    disabled?: boolean | undefined
    name?: string | undefined
    validate?: ((value: unknown) => string | null) | undefined
    validationMode?: 'onBlur' | 'onChange' | 'onSubmit' | undefined
    onFormSubmit?: ((values: Record<string, unknown>) => void) | undefined
    form?: boolean
    [key: string]: unknown
  } = $props()
</script>

{#snippet field()}
  <Field.Root {disabled} {name} {validate} {validationMode}>
    {#if label}<Field.Label>Name</Field.Label>{/if}
    <Input {...rest} />
    {#if description}<Field.Description data-testid="description">Help text</Field.Description>{/if}
  </Field.Root>
{/snippet}

{#if form}
  <Form {onFormSubmit}>
    {@render field()}
    <button type="submit">Send</button>
  </Form>
{:else}
  {@render field()}
{/if}
