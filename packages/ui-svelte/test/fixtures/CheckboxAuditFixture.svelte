<script lang="ts">
  import { Checkbox } from '../../src/checkbox'
  import { CheckboxGroup } from '../../src/checkbox-group'
  import { Field } from '../../src/field'

  let {
    variant = 'plain',
    checked = $bindable(),
    value = $bindable(),
    ref = $bindable(null),
    indicatorRef = $bindable(null),
    root = {},
    indicator = {},
    group = {},
    field = {},
  }: Record<string, any> = $props()
</script>

{#if variant === 'plain'}
  <Checkbox.Root data-testid="root" bind:ref {...root}>
    <Checkbox.Indicator data-testid="indicator" bind:ref={indicatorRef} {...indicator} />
  </Checkbox.Root>
{:else if variant === 'bound'}
  <Checkbox.Root data-testid="root" bind:checked />
{:else if variant === 'render'}
  <Checkbox.Root data-testid="root" nativeButton {...root}>
    {#snippet render(props, state)}<button {...props} data-seen={String(state.checked)}></button>{/snippet}
  </Checkbox.Root>
{:else if variant === 'field'}
  <Field.Root name="terms" {...field}>
    <Field.Label data-testid="label">
      Accept
      <Checkbox.Root data-testid="root" {...root} />
    </Field.Label>
  </Field.Root>
{:else if variant === 'form'}
  <form data-testid="form">
    <Checkbox.Root data-testid="root" {...root} />
  </form>
{:else if variant === 'group'}
  <CheckboxGroup data-testid="group" bind:value {...group}>
    <Checkbox.Root data-testid="a" value="a" />
    <Checkbox.Root data-testid="b" value="b" />
  </CheckboxGroup>
{:else if variant === 'group-field'}
  <form data-testid="form">
    <Field.Root name="fruits" {...field}>
      <CheckboxGroup data-testid="group" {...group}>
        <Checkbox.Root data-testid="a" value="a" />
        <Checkbox.Root data-testid="b" value="b" />
      </CheckboxGroup>
    </Field.Root>
  </form>
{/if}
