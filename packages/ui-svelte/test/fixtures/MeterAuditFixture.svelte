<script lang="ts">
  import { untrack } from 'svelte'
  import { Meter } from '../../src/meter'

  let {
    root = {},
    track = {},
    indicator = {},
    value = {},
    label = {},
    showLabel = true,
    snippetValue = false,
    renderPart = '',
    record = (_: string, __: unknown) => {},
  }: {
    root?: Record<string, any>
    track?: Record<string, unknown>
    indicator?: Record<string, unknown>
    value?: Record<string, unknown>
    label?: Record<string, unknown>
    showLabel?: boolean
    snippetValue?: boolean
    renderPart?: string
    record?: (name: string, value: unknown) => void
  } = $props()
  let refs = $state<Record<string, HTMLElement | null>>({ root: null, track: null, indicator: null, value: null, label: null })
  $effect(() => {
    const current = { ...refs }
    untrack(() => record('refs', current))
  })
</script>

{#snippet custom(props: Record<string, any>, state: any)}
  <i data-rendered="meter" {...props}>{@render props.children?.()}</i>
{/snippet}

<Meter.Root data-testid="root" bind:ref={refs.root} render={renderPart === 'root' ? custom : undefined} {...root as { value: number }}>
  {#if showLabel}
    <Meter.Label data-testid="label" bind:ref={refs.label} render={renderPart === 'label' ? custom : undefined} {...label}>Storage</Meter.Label>
  {/if}
  <Meter.Track data-testid="track" bind:ref={refs.track} render={renderPart === 'track' ? custom : undefined} {...track}>
    <Meter.Indicator data-testid="indicator" bind:ref={refs.indicator} render={renderPart === 'indicator' ? custom : undefined} {...indicator} />
  </Meter.Track>
  {#if snippetValue}
    <Meter.Value data-testid="value" bind:ref={refs.value} {...value}>
      {#snippet children(formattedValue, rawValue)}
        <b>{formattedValue}|{rawValue}</b>
      {/snippet}
    </Meter.Value>
  {:else}
    <Meter.Value data-testid="value" bind:ref={refs.value} render={renderPart === 'value' ? custom : undefined} {...value} />
  {/if}
</Meter.Root>
