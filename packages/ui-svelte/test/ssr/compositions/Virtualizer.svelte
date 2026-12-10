<script lang="ts">
  import { Virtualizer } from '../../../src/virtualizer'

  const items = Array.from({ length: 100 }, (_, index) => `Item ${index + 1}`)
</script>

<Virtualizer {items} aria-label="Items" style="height: 200px; overflow: auto">
  {#snippet children(item: string, _index: number, props: Record<string | symbol, any>)}
    <div {...props}>{item}</div>
  {/snippet}
</Virtualizer>
