<script lang="ts">
  import { GridList } from '@hamur/ui-svelte/grid-list'
  import { play } from './_play'

  const people = [
    { value: 'ada', name: 'Ada Lovelace', email: 'ada@example.com' },
    { value: 'grace', name: 'Grace Hopper', email: 'grace@example.com' },
    { value: 'alan', name: 'Alan Turing', email: 'alan@example.com', away: true },
    { value: 'katherine', name: 'Katherine Johnson', email: 'katherine@example.com' },
    { value: 'edsger', name: 'Edsger Dijkstra', email: 'edsger@example.com' },
  ]
  let value = $state<string[]>(['ada'])
</script>

<div class="stack">
  <GridList.Root
    class="grid-list"
    aria-label="Recipients"
    selectable
    multiple
    {value}
    {...play('Root', { onValueChange: (next: string[]) => (value = next) })}
  >
    {#each people as person (person.value)}
      <GridList.Item value={person.value} disabled={person.away} class="grid-list-item" {...play('Item')}>
        <GridList.ItemContent class="grid-list-cell" {...play('ItemContent')}>
          <GridList.ItemIndicator keepMounted class="grid-list-check" {...play('ItemIndicator')}>
            <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M3 8.5l3.5 3.5 6.5-8" /></svg>
          </GridList.ItemIndicator>
          <span class="grid-list-body">
            <GridList.ItemText class="grid-list-text" {...play('ItemText')}>{person.name}</GridList.ItemText>
            <GridList.ItemDescription class="grid-list-description" {...play('ItemDescription')}
              >{person.away ? 'Away until Monday' : person.email}</GridList.ItemDescription
            >
          </span>
        </GridList.ItemContent>
      </GridList.Item>
    {/each}
  </GridList.Root>
  <p class="muted">Selected: {value.join(', ') || 'none'}</p>
</div>
