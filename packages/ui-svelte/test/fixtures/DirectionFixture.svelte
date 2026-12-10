<script lang="ts">
  import { DirectionProvider } from '../../src/direction-provider'
  import type { TextDirection } from '../../src/direction-provider'
  import DirectionProbe from './DirectionProbe.svelte'

  let {
    direction,
    inner,
    outside = false,
  }: {
    direction?: TextDirection | undefined
    inner?: TextDirection | undefined
    outside?: boolean
  } = $props()
</script>

{#if outside}
  <DirectionProbe testid="outside" />
{:else}
  <DirectionProvider {direction}>
    <DirectionProbe testid="outer" />
    {#if inner}
      <DirectionProvider direction={inner}>
        <DirectionProbe testid="inner" />
      </DirectionProvider>
    {/if}
  </DirectionProvider>
{/if}
