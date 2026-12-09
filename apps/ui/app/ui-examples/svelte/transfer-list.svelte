<script lang="ts">
  import {
    TransferList,
    TransferListAction,
    TransferListActions,
    TransferListEmpty,
    TransferListItem,
    TransferListItemIndicator,
    TransferListItemText,
    TransferListLabel,
    TransferListList,
    TransferListSource,
    TransferListTarget,
  } from '#lib/components/ui/transfer-list/index.js'

  const upgrades = ['Leather seats', 'Front seat warmers', 'Rear bike rack', 'Sunroof']
  const actions = ['moveAllToTarget', 'moveToTarget', 'moveToSource', 'moveAllToSource'] as const
</script>

{#snippet item(value: string)}
  <TransferListItem {value}>
    <TransferListItemText>{value}</TransferListItemText>
    <TransferListItemIndicator keepMounted />
  </TransferListItem>
{/snippet}

<TransferList aria-label="Upgrades" items={upgrades} defaultValue={['Rear bike rack']}>
  <TransferListSource>
    <TransferListLabel>Available</TransferListLabel>
    <TransferListList defaultSelection={['Sunroof']} children={item} />
    <TransferListEmpty>No upgrades available</TransferListEmpty>
  </TransferListSource>
  <TransferListActions>
    {#each actions as action (action)}
      <TransferListAction {action} />
    {/each}
  </TransferListActions>
  <TransferListTarget>
    <TransferListLabel>Chosen</TransferListLabel>
    <TransferListList children={item} />
    <TransferListEmpty>No upgrades chosen</TransferListEmpty>
  </TransferListTarget>
</TransferList>
