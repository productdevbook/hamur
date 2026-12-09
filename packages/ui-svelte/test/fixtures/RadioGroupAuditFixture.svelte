<script lang="ts">
  import { DirectionProvider } from '../../src/direction-provider'
  import { Field } from '../../src/field'
  import { Fieldset } from '../../src/fieldset'
  import { Form } from '../../src/form'
  import { Radio } from '../../src/radio'
  import { RadioGroup } from '../../src/radio-group'

  let {
    variant = 'group',
    group = {},
    field = {},
    a = {},
    b = {},
    ref = $bindable(null),
    onFormSubmit,
  }: Record<string, any> = $props()
</script>

{#snippet radios()}
  <Radio.Root data-testid="a" value="a" {...a}><Radio.Indicator /></Radio.Root>
  <Radio.Root data-testid="b" value="b" {...b}><Radio.Indicator /></Radio.Root>
  <Radio.Root data-testid="c" value="c"><Radio.Indicator /></Radio.Root>
{/snippet}

{#if variant === 'group'}
  <RadioGroup data-testid="group" bind:ref {...group}>
    {@render radios()}
  </RadioGroup>
{:else if variant === 'render'}
  <RadioGroup data-testid="group" {...group}>
    {#snippet render(props: Record<string, any>, state: Record<string, any>)}
      <section
        {...props}
        data-seen={`${state.disabled}-${state.readOnly}-${state.required}`}
      >
        {@render radios()}
      </section>
    {/snippet}
  </RadioGroup>
{:else if variant === 'direction'}
  <DirectionProvider direction="rtl">
    <RadioGroup data-testid="group" {...group}>
      {@render radios()}
    </RadioGroup>
  </DirectionProvider>
{:else if variant === 'field'}
  <Field.Root name="letter" {...field}>
    <Field.Label data-testid="label">Letter</Field.Label>
    <RadioGroup data-testid="group" {...group}>
      {@render radios()}
    </RadioGroup>
  </Field.Root>
  <button type="button" data-testid="outside">Outside</button>
{:else if variant === 'fieldset'}
  <Fieldset.Root>
    <Fieldset.Legend data-testid="legend">Letter</Fieldset.Legend>
    <RadioGroup data-testid="group" {...group}>
      {@render radios()}
    </RadioGroup>
  </Fieldset.Root>
{:else if variant === 'form'}
  <Form {onFormSubmit}>
    <Field.Root name="letter">
      <RadioGroup data-testid="group" {...group}>
        {@render radios()}
      </RadioGroup>
    </Field.Root>
    <button type="submit" data-testid="submit">Send</button>
  </Form>
{/if}
