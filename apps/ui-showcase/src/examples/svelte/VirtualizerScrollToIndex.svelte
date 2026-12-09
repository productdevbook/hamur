<script lang="ts">
  import { Virtualizer, type VirtualizerActions } from '@hamur/ui-svelte/virtualizer'

  type Align = 'auto' | 'start' | 'center' | 'end'

  const aligns: Align[] = ['auto', 'start', 'center', 'end']
  const COUNT = 10000
  const rows = Array.from({ length: COUNT }, (_, index) => index)
  const notes = ['', 'A second line of detail for this row.', '']
  const actionsRef: { current: VirtualizerActions | null } = { current: null }
  let index = $state(5000)
  let align = $state<Align>('start')
  let range = $state({ start: 0, end: 15 })
</script>

<div class="stack">
  <div class="virtualizer-controls">
    <label class="field">
      Row
      <input
        class="input"
        type="number"
        min="0"
        max={COUNT - 1}
        value={index}
        oninput={(event) =>
          (index = Math.min(COUNT - 1, Math.max(0, Number(event.currentTarget.value) || 0)))}
      />
    </label>
    <label class="field">
      Align
      <select class="input" onchange={(event) => (align = event.currentTarget.value as Align)}>
        {#each aligns as value (value)}
          <option {value} selected={value === align}>{value}</option>
        {/each}
      </select>
    </label>
    <button class="button" type="button" onclick={() => actionsRef.current?.scrollToIndex(index, { align })}>
      Scroll
    </button>
  </div>
  <Virtualizer
    class="virtualizer-list" style="height: 280px"
    role="list"
    aria-label="Rows"
    tabindex={0}
    items={rows}
    estimatedItemHeight={40}
    {actionsRef}
    onRangeChange={(next: { start: number; end: number }) => (range = next)}
  >
    {#snippet children(row: number, _index: number, props: Record<string | symbol, any>)}
      <div {...props} role="listitem" class="virtualizer-row" data-row={row}>
        <span>Row {row}</span>
        {#if notes[row % notes.length]}
          <span class="virtualizer-row-meta">{notes[row % notes.length]}</span>
        {/if}
      </div>
    {/snippet}
  </Virtualizer>
  <p class="muted">Rendered rows {range.start} to {range.end - 1}</p>
</div>
