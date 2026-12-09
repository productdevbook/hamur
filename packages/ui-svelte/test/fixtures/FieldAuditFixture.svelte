<script lang="ts">
  import { Field } from '../../src/field'
  import { Fieldset } from '../../src/fieldset'
  import { Form } from '../../src/form'
  import { Switch } from '../../src/switch'

  let {
    variant = 'plain',
    root = {},
    label = {},
    description = {},
    error = {},
    control = {},
    item = {},
    fieldset = {},
    form = {},
    value = $bindable(),
    ref = $bindable(null),
    controlRef = $bindable(null),
    onvalidity,
    rootInstance = $bindable(),
    formInstance = $bindable(),
  }: Record<string, any> = $props()

</script>

{#if variant === 'plain'}
  <Field.Root name="email" data-testid="root" bind:ref bind:this={rootInstance} {...root}>
    <Field.Label data-testid="label" {...label}>Email</Field.Label>
    <Field.Control data-testid="control" bind:ref={controlRef} {...control} />
    <Field.Description data-testid="description" {...description}>Help</Field.Description>
    <Field.Error data-testid="error" {...error} />
    <Field.Validity>
      {#snippet children(state)}
        <span data-testid="validity" data-valid={String(state.validity.valid)} data-error={state.error}
          >{state.transitionStatus ?? 'idle'}</span
        >
      {/snippet}
    </Field.Validity>
  </Field.Root>
{:else if variant === 'bound'}
  <Field.Root name="email">
    <Field.Control data-testid="control" bind:value />
  </Field.Root>
{:else if variant === 'render'}
  <Field.Root name="email" {...root}>
    <Field.Label data-testid="label" nativeLabel={false} {...label}>
      {#snippet render(props, state)}<span {...props} data-seen={String(state.disabled)}></span>{/snippet}
      Email
    </Field.Label>
    <Field.Control data-testid="control" />
  </Field.Root>
{:else if variant === 'item'}
  <Field.Root name="choice" {...root}>
    <Field.Item data-testid="item" {...item}>
      <Field.Label data-testid="label">
        Pick
        <Switch.Root data-testid="switch"><Switch.Thumb /></Switch.Root>
      </Field.Label>
      <Field.Description data-testid="description">Why</Field.Description>
    </Field.Item>
  </Field.Root>
{:else if variant === 'fieldset'}
  <Fieldset.Root data-testid="fieldset" {...fieldset}>
    <Fieldset.Legend data-testid="legend">Settings</Fieldset.Legend>
    <Fieldset.Root data-testid="inner">
      <Field.Root data-testid="field">
        <Field.Control data-testid="control" />
      </Field.Root>
    </Fieldset.Root>
  </Fieldset.Root>
{:else if variant === 'form'}
  <Form data-testid="form" bind:this={formInstance} {...form}>
    <Field.Root name="email" {...root}>
      <Field.Label data-testid="label">Email</Field.Label>
      <Field.Control data-testid="control" type="email" required />
      <Field.Error data-testid="error" match="valueMissing" {...error} />
    </Field.Root>
    <Field.Root name="other">
      <Field.Control data-testid="other" />
    </Field.Root>
    <button type="submit" data-testid="submit">Send</button>
  </Form>
{/if}
