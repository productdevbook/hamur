<script lang="ts">
  import { ColorPicker } from '../../src/color-picker'
  import { ColorSwatchPicker } from '../../src/color-swatch-picker'
  import { DirectionProvider } from '../../src/direction-provider'
  import { Field } from '../../src/field'
  import { Fieldset } from '../../src/fieldset'
  import { Form } from '../../src/form'

  let {
    variant = 'group',
    group = {},
    field = {},
    picker = {},
    a = {},
    b = {},
    ref = $bindable(null),
    renderPart = '',
    onFormSubmit,
  }: Record<string, any> = $props()
</script>

{#snippet custom(props: Record<string, any>, state: any)}
  <i data-rendered={`${state.checked ?? state.disabled}`} {...props}>{@render props.children?.()}</i>
{/snippet}

{#snippet items()}
  <ColorSwatchPicker.Item data-testid="a" value="#ff0000" render={renderPart === 'item' ? custom : undefined} {...a} />
  <ColorSwatchPicker.Item data-testid="b" value="#00ff00" {...b} />
  <ColorSwatchPicker.Item data-testid="c" value="#0000ff" />
{/snippet}

{#if variant === 'group'}
  <ColorSwatchPicker.Root data-testid="group" bind:ref render={renderPart === 'root' ? custom : undefined} {...group}>
    {@render items()}
  </ColorSwatchPicker.Root>
{:else if variant === 'direction'}
  <DirectionProvider direction="rtl">
    <ColorSwatchPicker.Root data-testid="group" {...group}>
      {@render items()}
    </ColorSwatchPicker.Root>
  </DirectionProvider>
{:else if variant === 'field'}
  <Field.Root name="accent" {...field}>
    <Field.Label data-testid="label">Accent</Field.Label>
    <ColorSwatchPicker.Root data-testid="group" {...group}>
      {@render items()}
    </ColorSwatchPicker.Root>
    <Field.Description data-testid="description">Pick one</Field.Description>
  </Field.Root>
  <button type="button" data-testid="outside">Outside</button>
{:else if variant === 'fieldset'}
  <Fieldset.Root>
    <Fieldset.Legend data-testid="legend">Accent</Fieldset.Legend>
    <ColorSwatchPicker.Root data-testid="group" {...group}>
      {@render items()}
    </ColorSwatchPicker.Root>
  </Fieldset.Root>
{:else if variant === 'form'}
  <Form {onFormSubmit}>
    <Field.Root name="accent">
      <ColorSwatchPicker.Root data-testid="group" {...group}>
        {@render items()}
      </ColorSwatchPicker.Root>
    </Field.Root>
    <button type="submit" data-testid="submit">Send</button>
  </Form>
{:else if variant === 'picker'}
  <ColorPicker.Root defaultValue="#00ff00" data-testid="picker" {...picker}>
    <ColorSwatchPicker.Root data-testid="group" {...group}>
      {@render items()}
    </ColorSwatchPicker.Root>
  </ColorPicker.Root>
{:else if variant === 'orphan'}
  <ColorSwatchPicker.Item value="#ff0000" />
{/if}
