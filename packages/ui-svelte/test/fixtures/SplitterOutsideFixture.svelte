<script lang="ts">
  import { Splitter } from '../../src/splitter'
  let { part = 'panel' }: { part?: string } = $props()
</script>

{#if part === 'panel'}
  <Splitter.Panel value="a">Orphan</Splitter.Panel>
{:else}
  <Splitter.Separator />
{/if}
