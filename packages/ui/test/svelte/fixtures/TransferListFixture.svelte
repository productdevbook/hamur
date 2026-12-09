<script lang="ts">
  import {
    TransferList,
    TransferListAction,
    TransferListActions,
    TransferListItem,
    TransferListItemIndicator,
    TransferListItemText,
    TransferListLabel,
    TransferListList,
    TransferListSource,
    TransferListTarget,
  } from '../../../svelte/transfer-list'

  type Action = 'moveAllToTarget' | 'moveToTarget' | 'moveToSource' | 'moveAllToSource'

  let {
    label,
    sourceLabel,
    targetLabel,
    items,
    defaultValue,
    defaultSelection,
    actions,
  }: {
    label: string
    sourceLabel: string
    targetLabel: string
    items: string[]
    defaultValue: string[]
    defaultSelection: string[]
    actions: readonly Action[]
  } = $props()
</script>

{#snippet item(value: string)}
  <TransferListItem {value}>
    <TransferListItemText>{value}</TransferListItemText>
    <TransferListItemIndicator keepMounted />
  </TransferListItem>
{/snippet}

<TransferList class="mt-7" aria-label={label} {items} {defaultValue}>
  <TransferListSource>
    <TransferListLabel>{sourceLabel}</TransferListLabel>
    <TransferListList {defaultSelection} children={item} />
  </TransferListSource>
  <TransferListActions>
    {#each actions as action (action)}
      <TransferListAction {action} />
    {/each}
  </TransferListActions>
  <TransferListTarget>
    <TransferListLabel>{targetLabel}</TransferListLabel>
    <TransferListList children={item} />
  </TransferListTarget>
</TransferList>
