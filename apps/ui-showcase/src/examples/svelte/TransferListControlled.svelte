<script lang="ts">
  import { TransferList } from '@hamur/ui-svelte/transfer-list'
  import type {
    TransferListRootActions,
    TransferListRootChangeEventDetails,
  } from '@hamur/ui-svelte/transfer-list'

  interface Reviewer {
    id: string
    name: string
    away?: boolean
  }

  const reviewers: Reviewer[] = [
    { id: 'ada', name: 'Ada Lovelace' },
    { id: 'grace', name: 'Grace Hopper' },
    { id: 'alan', name: 'Alan Turing', away: true },
    { id: 'katherine', name: 'Katherine Johnson' },
    { id: 'edsger', name: 'Edsger Dijkstra' },
  ]
  const nameOf = (reviewer: Reviewer) => reviewer.name
  const sameReviewer = (item: Reviewer, value: Reviewer) => item.id === value.id
  const isAway = (reviewer: Reviewer) => reviewer.away === true
  let value = $state.raw<Reviewer[]>([reviewers[1]])
  let change = $state('none yet')
  const actionsRef: { current: TransferListRootActions | null } = { current: null }
  function onValueChange(next: Reviewer[], details: TransferListRootChangeEventDetails) {
    value = next
    change = `${details.action} by ${details.reason}`
  }
</script>

{#snippet reviewer(item: Reviewer)}
  <TransferList.Item class="transfer-list-item" value={item}>
    <TransferList.ItemIndicator class="transfer-list-item-indicator">✓</TransferList.ItemIndicator>
    <TransferList.ItemText class="transfer-list-item-text">
      {item.away ? `${item.name} (away)` : item.name}
    </TransferList.ItemText>
  </TransferList.Item>
{/snippet}

<div class="stack">
  <TransferList.Root
    class="transfer-list"
    aria-label="Reviewers"
    items={reviewers}
    {value}
    {onValueChange}
    itemToStringLabel={nameOf}
    isItemEqualToValue={sameReviewer}
    isItemDisabled={isAway}
    {actionsRef}
  >
    <TransferList.Source class="transfer-list-side">
      <TransferList.Label class="transfer-list-label">Team</TransferList.Label>
      <TransferList.List class="transfer-list-list" children={reviewer} />
      <TransferList.Empty class="transfer-list-empty">Everyone is reviewing</TransferList.Empty>
    </TransferList.Source>
    <div class="transfer-list-actions">
      <TransferList.Action class="button" action="moveToTarget">Add</TransferList.Action>
      <TransferList.Action class="button" action="moveToSource">Remove</TransferList.Action>
    </div>
    <TransferList.Target class="transfer-list-side">
      <TransferList.Label class="transfer-list-label">Reviewers</TransferList.Label>
      <TransferList.List class="transfer-list-list" children={reviewer} />
      <TransferList.Empty class="transfer-list-empty">No reviewer yet</TransferList.Empty>
    </TransferList.Target>
  </TransferList.Root>
  <div class="row">
    <button
      type="button"
      class="button transfer-list-everyone"
      onclick={() => actionsRef.current?.move('moveAllToTarget')}
    >
      Add everyone
    </button>
    <button type="button" class="button transfer-list-clear" onclick={() => (value = [])}>
      Clear
    </button>
  </div>
  <p class="muted transfer-list-value">Reviewers: {value.map(nameOf).join(', ') || 'none'}</p>
  <p class="muted transfer-list-change">Last change: {change}</p>
</div>
