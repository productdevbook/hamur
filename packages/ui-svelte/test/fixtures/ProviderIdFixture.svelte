<script lang="ts">
  import { CSPProvider } from '../../src/csp-provider'
  import { DirectionProvider } from '../../src/direction-provider'
  import ProviderIdProbe from './ProviderIdProbe.svelte'

  let { wrapped = false }: { wrapped?: boolean } = $props()
</script>

{#if wrapped}
  <DirectionProvider direction="rtl">
    <CSPProvider nonce="abc">
      <ProviderIdProbe />
    </CSPProvider>
  </DirectionProvider>
{:else}
  <ProviderIdProbe />
{/if}
