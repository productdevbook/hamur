<script lang="ts">
  import { untrack } from 'svelte'
  import { Progress } from '../../src/progress'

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
  <i data-rendered={state.status} {...props}>{@render props.children?.()}</i>
{/snippet}

<Progress.Root data-testid="root" bind:ref={refs.root} render={renderPart === 'root' ? custom : undefined} {...root as { value: number | null }}>
  {#if showLabel}
    <Progress.Label data-testid="label" bind:ref={refs.label} render={renderPart === 'label' ? custom : undefined} {...label}>Loading</Progress.Label>
  {/if}
  <Progress.Track data-testid="track" bind:ref={refs.track} render={renderPart === 'track' ? custom : undefined} {...track}>
    <Progress.Indicator data-testid="indicator" bind:ref={refs.indicator} render={renderPart === 'indicator' ? custom : undefined} {...indicator} />
  </Progress.Track>
  {#if snippetValue}
    <Progress.Value data-testid="value" bind:ref={refs.value} {...value}>
      {#snippet children(formattedValue, rawValue)}
        <b>{formattedValue}|{rawValue}</b>
      {/snippet}
    </Progress.Value>
  {:else}
    <Progress.Value data-testid="value" bind:ref={refs.value} render={renderPart === 'value' ? custom : undefined} {...value} />
  {/if}
</Progress.Root>
