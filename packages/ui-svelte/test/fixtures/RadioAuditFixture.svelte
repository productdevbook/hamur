<script lang="ts">
  import { Field } from '../../src/field'
  import { Form } from '../../src/form'
  import { Radio } from '../../src/radio'
  import { RadioGroup } from '../../src/radio-group'

  let {
    variant = 'group',
    group = {},
    a = {},
    b = {},
    indicator = {},
    field = {},
    aRef = $bindable(null),
    indicatorRef = $bindable(null),
    onFormSubmit,
  }: Record<string, any> = $props()
</script>

{#if variant === 'group'}
  <RadioGroup data-testid="group" name="letter" {...group}>
    <Radio.Root data-testid="a" value="a" bind:ref={aRef} {...a}>
      <Radio.Indicator data-testid="a-indicator" bind:ref={indicatorRef} {...indicator} />
    </Radio.Root>
    <Radio.Root data-testid="b" value="b" {...b}>
      <Radio.Indicator data-testid="b-indicator" {...indicator} />
    </Radio.Root>
  </RadioGroup>
{:else if variant === 'alone'}
  <Radio.Root data-testid="a" value="" {...a}><Radio.Indicator data-testid="a-indicator" /></Radio.Root>
  <Radio.Root data-testid="b" value="x" {...b} />
{:else if variant === 'render'}
  <RadioGroup data-testid="group">
    <Radio.Root data-testid="a" value="a" nativeButton {...a}>
      {#snippet render(props, state)}<button {...props} data-seen={String(state.checked)}></button>{/snippet}
    </Radio.Root>
  </RadioGroup>
{:else if variant === 'field'}
  <form data-testid="form">
    <Field.Root name="letter" {...field}>
      <Field.Label data-testid="label">
        Letter
        <RadioGroup data-testid="group">
          <Radio.Root data-testid="a" value="a" />
          <Radio.Root data-testid="b" value="b" />
        </RadioGroup>
      </Field.Label>
      <Field.Description data-testid="description">Pick</Field.Description>
      <Field.Error data-testid="error" match={true} />
    </Field.Root>
  </form>
{:else if variant === 'form'}
  <Form {onFormSubmit}>
    <Field.Root name="letter">
      <RadioGroup data-testid="group" defaultValue="b">
        <Radio.Root data-testid="a" value="a" />
        <Radio.Root data-testid="b" value="b" />
      </RadioGroup>
    </Field.Root>
    <button type="submit" data-testid="submit">Send</button>
  </Form>
{/if}
