<script lang="ts">
  import { Log } from '../../src/log'

  let {
    ids,
    anchoring = 'auto',
    root = {},
  }: { ids: number[]; anchoring?: string; root?: Record<string, any> } = $props()
</script>

<Log.Root {...root}>
  <Log.Viewport
    data-testid="viewport"
    aria-label="Build output"
    style="height: 200px; width: 300px; overflow: auto; overflow-anchor: {anchoring}"
  >
    <Log.Content>
      {#each ids as id (id)}
        <Log.Item data-testid="line-{id}" style="height: 20px; overflow: hidden">Line {id}</Log.Item>
      {/each}
    </Log.Content>
  </Log.Viewport>
  <Log.JumpToEnd data-testid="jump" />
  <Log.Status />
</Log.Root>
