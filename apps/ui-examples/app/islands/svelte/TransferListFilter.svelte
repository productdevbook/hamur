<script lang="ts">
  import { TransferList } from '@hamur/ui-svelte/transfer-list'

  const cities = [
    'Amsterdam',
    'Berlin',
    'Lisbon',
    'Madrid',
    'Oslo',
    'Paris',
    'Prague',
    'Rome',
    'Stockholm',
    'Vienna',
    'Warsaw',
    'Zurich',
  ]
</script>

{#snippet city(item: string)}
  <TransferList.Item class="transfer-list-item" value={item}>
    <TransferList.ItemIndicator class="transfer-list-item-indicator">✓</TransferList.ItemIndicator>
    <TransferList.ItemText class="transfer-list-item-text">{item}</TransferList.ItemText>
  </TransferList.Item>
{/snippet}

<TransferList.Root
  class="transfer-list"
  aria-label="Office cities"
  items={cities}
  defaultValue={['Lisbon']}
>
  <TransferList.Source class="transfer-list-side">
    <TransferList.Label class="transfer-list-label">Available</TransferList.Label>
    <TransferList.Filter
      class="input transfer-list-filter"
      aria-label="Filter available"
      placeholder="Filter"
    />
    <TransferList.List class="transfer-list-list" children={city} />
    <TransferList.Empty class="transfer-list-empty">No city to show</TransferList.Empty>
  </TransferList.Source>
  <div class="transfer-list-actions">
    <TransferList.Action class="button" action="moveToTarget">Add</TransferList.Action>
    <TransferList.Action class="button" action="moveAllToTarget">Add shown</TransferList.Action>
    <TransferList.Action class="button" action="moveToSource">Remove</TransferList.Action>
    <TransferList.Action class="button" action="moveAllToSource">Remove shown</TransferList.Action>
  </div>
  <TransferList.Target class="transfer-list-side">
    <TransferList.Label class="transfer-list-label">Chosen</TransferList.Label>
    <TransferList.Filter
      class="input transfer-list-filter"
      aria-label="Filter chosen"
      placeholder="Filter"
    />
    <TransferList.List class="transfer-list-list" children={city} />
    <TransferList.Empty class="transfer-list-empty">No city to show</TransferList.Empty>
  </TransferList.Target>
</TransferList.Root>
