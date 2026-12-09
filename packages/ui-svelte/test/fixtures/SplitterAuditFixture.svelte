<script lang="ts">
  import { Splitter } from '../../src/splitter'

  let {
    root = {},
    first = {},
    second = {},
    separator = {},
    third = false,
    renderSeparator = false,
    attach,
    record,
  }: Record<string, any> = $props()

  let rootRef = $state<HTMLElement | null>(null)
  let firstRef = $state<HTMLElement | null>(null)
  let separatorRef = $state<HTMLElement | null>(null)
  $effect(() => {
    record?.('root', rootRef)
    record?.('panel', firstRef)
    record?.('separator', separatorRef)
  })
</script>

{#snippet custom(props: Record<string, any>, state: Record<string, any>)}
  <div
    {...props}
    data-rendered-dragging={String(state.dragging)}
    data-rendered-orientation={state.orientation}
  ></div>
{/snippet}

<Splitter.Root
  data-testid="root"
  defaultValue={{ a: 50, b: 50 }}
  bind:ref={rootRef}
  {...root}
  {@attach (node: HTMLElement) => attach?.(node)}
>
  <Splitter.Panel data-testid="a" value="a" aria-label="Files" bind:ref={firstRef} {...first}>
    A
  </Splitter.Panel>
  {#if renderSeparator}
    <Splitter.Separator data-testid="sep" render={custom} bind:ref={separatorRef} {...separator} />
  {:else}
    <Splitter.Separator data-testid="sep" bind:ref={separatorRef} {...separator} />
  {/if}
  <Splitter.Panel data-testid="b" value="b" aria-label="Editor" {...second}>B</Splitter.Panel>
  {#if third}
    <Splitter.Separator data-testid="sep2" aria-label="Resize the outline" />
    <Splitter.Panel data-testid="c" value="c" aria-label="Outline" defaultSize={20}>C</Splitter.Panel>
  {/if}
</Splitter.Root>
