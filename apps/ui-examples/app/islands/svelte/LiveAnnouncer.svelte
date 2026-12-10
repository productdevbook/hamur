<script lang="ts">
  import { LiveAnnouncer, announce } from '@hamur/ui-svelte/live-announcer'
  import { play } from './_play'

  let items = $state<string[]>([])
  let said = $state('Nothing yet')

  function add() {
    items.push(`Item ${items.length + 1}`)
    announce('Item added')
    said = 'Item added (polite)'
  }

  function fail() {
    announce('Could not add item', { politeness: 'assertive' })
    said = 'Could not add item (assertive)'
  }
</script>

<div class="stack">
  <LiveAnnouncer {...play('LiveAnnouncer')} />
  <div class="actions">
    <button class="button" type="button" onclick={add}>Add item</button>
    <button class="button danger" type="button" onclick={fail}>Add with error</button>
  </div>
  <ul class="la-list">
    {#each items as item (item)}
      <li>{item}</li>
    {/each}
  </ul>
  <p class="muted">Announced: <span class="la-said">{said}</span></p>
</div>
