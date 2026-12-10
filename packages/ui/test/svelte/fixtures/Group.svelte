<script lang="ts">
  import type { Component } from 'svelte'

  // Parts inside the parent they need (`RadioGroupItem`s in a `RadioGroup`, options in a select).
  let {
    Outer,
    outer = {},
    items,
  }: {
    Outer: Component<any> | string
    outer?: Record<string, unknown>
    items: Array<{ Component: Component<any>; props?: Record<string, unknown> }>
  } = $props()
</script>

{#if typeof Outer === 'string'}
  <svelte:element this={Outer} {...outer}>
    {#each items as item, index (index)}<item.Component {...item.props} />{/each}
  </svelte:element>
{:else}
  <Outer {...outer}>
    {#each items as item, index (index)}<item.Component {...item.props} />{/each}
  </Outer>
{/if}
