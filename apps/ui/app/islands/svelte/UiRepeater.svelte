<script lang="ts">
  import {
    Repeater,
    RepeaterAdd,
    RepeaterHandle,
    RepeaterItem,
    RepeaterList,
    RepeaterMoveButton,
    RepeaterRemove,
    RepeaterUndo,
  } from '@hamur/ui/svelte/repeater/index.js'
  const stops = [{ id: 'a', place: 'Berlin' }, { id: 'b', place: 'Prague' }]
  const addStop = () => ({ id: crypto.randomUUID(), place: '' })
</script>

<Repeater class="max-w-80" defaultValue={stops} createItem={addStop}>
  <RepeaterList aria-label="Stops">
    {#snippet children(item)}
      <RepeaterItem value={item}>
        <RepeaterHandle>⠿</RepeaterHandle>
        <input aria-label="Stop" class="h-8 min-w-0 flex-1 rounded-sm border px-2 focus-visible:ring-2 focus-visible:ring-ring" value={item.place} />
        <RepeaterMoveButton to="previous">↑</RepeaterMoveButton>
        <RepeaterMoveButton to="next">↓</RepeaterMoveButton>
        <RepeaterRemove>×</RepeaterRemove>
      </RepeaterItem>
    {/snippet}
  </RepeaterList>
  <RepeaterAdd>Add stop</RepeaterAdd>
  <RepeaterUndo>Undo</RepeaterUndo>
</Repeater>
