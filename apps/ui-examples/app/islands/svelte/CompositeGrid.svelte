<script lang="ts">
  import { Composite } from '@hamur/ui-svelte/composite'

  const rows = [
    ['Top left', 'Top', 'Top right'],
    ['Left', 'Center', 'Right'],
    ['Bottom left', 'Bottom', 'Bottom right'],
  ]
  const cells = rows.flat()
  let align = $state(4)
</script>

<div class="stack">
  <Composite.Root
    class="composite-grid"
    role="grid"
    aria-label="Alignment"
    cols={3}
    loopFocus={false}
    enableHomeAndEndKeys
    defaultHighlightedIndex={4}
    onHighlightedIndexChange={(index) => (align = index)}
  >
    {#each rows as row, r (r)}
      <div class="composite-row" role="row">
        {#each row as cell, c (cell)}
          <Composite.Item
            class="composite-cell"
            role="gridcell"
            aria-label={cell}
            aria-selected={align === r * 3 + c}
          />
        {/each}
      </div>
    {/each}
  </Composite.Root>
  <p class="muted">Alignment: {cells[align]}</p>
</div>
