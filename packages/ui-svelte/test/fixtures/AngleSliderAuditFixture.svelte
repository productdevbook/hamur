<script lang="ts">
  import { untrack } from 'svelte'
  import { AngleSlider } from '../../src/angle-slider'
  import { Field } from '../../src/field'
  import { Form } from '../../src/form'

  let {
    variant = 'plain',
    root = {},
    label = {},
    control = {},
    indicator = {},
    marker = {},
    thumb = {},
    value = {},
    field = {},
    renderPart = '',
    snippetValue = false,
    onFormSubmit,
    record = (_: string, __: unknown) => {},
  }: Record<string, any> = $props()
  let refs = $state<Record<string, HTMLElement | null>>({
    root: null,
    label: null,
    control: null,
    indicator: null,
    marker: null,
    thumb: null,
    value: null,
  })
  $effect(() => {
    const current = { ...refs }
    untrack(() => record('refs', current))
  })
</script>

{#snippet custom(props: Record<string, any>, state: any)}
  <i data-rendered={`${state.value}-${state.dragging}-${state.disabled}`} {...props}>{@render props.children?.()}</i>
{/snippet}

{#snippet body()}
  <AngleSlider.Label data-testid="label" bind:ref={refs.label} render={renderPart === 'label' ? custom : undefined} {...label}>Rotation</AngleSlider.Label>
  <AngleSlider.Control data-testid="control" bind:ref={refs.control} render={renderPart === 'control' ? custom : undefined} {...control}>
    <AngleSlider.Indicator data-testid="indicator" bind:ref={refs.indicator} render={renderPart === 'indicator' ? custom : undefined} {...indicator} />
    <AngleSlider.Marker data-testid="marker" value={90} bind:ref={refs.marker} render={renderPart === 'marker' ? custom : undefined} {...marker} />
    <AngleSlider.Marker data-testid="marker-0" value={0} />
    <AngleSlider.Thumb data-testid="thumb" bind:ref={refs.thumb} render={renderPart === 'thumb' ? custom : undefined} {...thumb} />
  </AngleSlider.Control>
  {#if snippetValue}
    <AngleSlider.Value data-testid="value" bind:ref={refs.value} {...value}>
      {#snippet children(formatted: string, raw: number)}<b>{formatted}|{raw}</b>{/snippet}
    </AngleSlider.Value>
  {:else}
    <AngleSlider.Value data-testid="value" bind:ref={refs.value} render={renderPart === 'value' ? custom : undefined} {...value} />
  {/if}
{/snippet}

{#if variant === 'plain'}
  <AngleSlider.Root data-testid="root" bind:ref={refs.root} render={renderPart === 'root' ? custom : undefined} {...root}>
    {@render body()}
  </AngleSlider.Root>
{:else if variant === 'field'}
  <Field.Root name="angle" {...field}>
    <AngleSlider.Root data-testid="root" bind:ref={refs.root} {...root}>
      {@render body()}
    </AngleSlider.Root>
    <Field.Description data-testid="description">Turn it</Field.Description>
  </Field.Root>
  <button type="button" data-testid="outside">Outside</button>
{:else if variant === 'form'}
  <Form {onFormSubmit}>
    <Field.Root name="angle">
      <AngleSlider.Root data-testid="root" {...root}>
        {@render body()}
      </AngleSlider.Root>
    </Field.Root>
    <button type="submit" data-testid="submit">Send</button>
  </Form>
{:else if variant === 'orphan'}
  <AngleSlider.Control data-testid="control" />
{/if}
