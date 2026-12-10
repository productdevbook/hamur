<script lang="ts">
  import { DirectionProvider } from '../../src/direction-provider'
  import { Field } from '../../src/field'
  import { Form } from '../../src/form'
  import { SegmentGroup } from '../../src/segment-group'

  let {
    variant = 'group',
    group = {},
    a = {},
    b = {},
    indicator = {},
    withIndicator = true,
    field = {},
    ref = $bindable(null),
    onFormSubmit,
  }: Record<string, any> = $props()
</script>

{#snippet segments()}
  {#if withIndicator}
    <SegmentGroup.Indicator data-testid="indicator" {...indicator} />
  {/if}
  <SegmentGroup.Item data-testid="a" value="a" {...a}>A</SegmentGroup.Item>
  <SegmentGroup.Item data-testid="b" value="b" {...b}>B</SegmentGroup.Item>
  <SegmentGroup.Item data-testid="c" value="c">C</SegmentGroup.Item>
{/snippet}

{#if variant === 'group'}
  <SegmentGroup.Root data-testid="group" aria-label="View" bind:ref {...group}>
    {@render segments()}
  </SegmentGroup.Root>
{:else if variant === 'render'}
  <SegmentGroup.Root data-testid="group" aria-label="View" {...group}>
    {#snippet render(props: Record<string, any>, state: Record<string, any>)}
      <section {...props} data-seen={`${state.value}-${state.orientation}-${state.disabled}`}>
        {@render props.children?.()}
      </section>
    {/snippet}
    <SegmentGroup.Item data-testid="a" value="a" {...a}>
      {#snippet render(props: Record<string, any>, state: Record<string, any>)}
        <span {...props} data-seen={`${state.checked}-${state.orientation}`}>{@render props.children?.()}</span>
      {/snippet}
      A
    </SegmentGroup.Item>
    <SegmentGroup.Indicator data-testid="indicator" {...indicator}>
      {#snippet render(props: Record<string, any>, state: Record<string, any>)}
        <span {...props} data-seen={`${state.value}-${state.orientation}-${state.activationDirection}-${state.resizing}`}></span>
      {/snippet}
    </SegmentGroup.Indicator>
  </SegmentGroup.Root>
{:else if variant === 'direction'}
  <DirectionProvider direction="rtl">
    <SegmentGroup.Root data-testid="group" aria-label="View" {...group}>
      {@render segments()}
    </SegmentGroup.Root>
  </DirectionProvider>
{:else if variant === 'field'}
  <Field.Root name="view" {...field}>
    <Field.Label data-testid="label">View</Field.Label>
    <SegmentGroup.Root data-testid="group" {...group}>
      {@render segments()}
    </SegmentGroup.Root>
  </Field.Root>
{:else if variant === 'form'}
  <Form {onFormSubmit}>
    <Field.Root name="view">
      <SegmentGroup.Root data-testid="group" aria-label="View" {...group}>
        {@render segments()}
      </SegmentGroup.Root>
    </Field.Root>
    <button type="submit" data-testid="submit">Send</button>
  </Form>
{:else if variant === 'item-alone'}
  <SegmentGroup.Item value="a">A</SegmentGroup.Item>
{:else if variant === 'indicator-alone'}
  <SegmentGroup.Indicator />
{:else if variant === 'two-indicators'}
  <SegmentGroup.Root aria-label="View" defaultValue="a">
    <SegmentGroup.Indicator />
    <SegmentGroup.Indicator />
    <SegmentGroup.Item value="a">A</SegmentGroup.Item>
  </SegmentGroup.Root>
{/if}
