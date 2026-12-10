<script lang="ts">
  import { TransferList } from '../../../src/transfer-list'

  const items = ['Leather seats', 'Front seat warmers', 'Rear bike rack', 'Sunroof']
</script>

<TransferList.Root aria-label="Upgrades" name="upgrades" {items} defaultValue={['Rear bike rack']}>
  <TransferList.Source>
    <TransferList.Label>Available</TransferList.Label>
    <TransferList.Filter aria-label="Filter available" />
    <TransferList.List>
      {#snippet children(item)}
        <TransferList.Item value={item}>
          <TransferList.ItemIndicator keepMounted />
          <TransferList.ItemText>{item}</TransferList.ItemText>
        </TransferList.Item>
      {/snippet}
    </TransferList.List>
    <TransferList.Empty>No items available</TransferList.Empty>
  </TransferList.Source>
  <TransferList.Action action="moveToTarget">Add</TransferList.Action>
  <TransferList.Action action="moveAllToTarget" />
  <TransferList.Action action="moveToSource">Remove</TransferList.Action>
  <TransferList.Target>
    <TransferList.Label>Chosen</TransferList.Label>
    <TransferList.List>
      {#snippet children(item)}
        <TransferList.Item value={item}>{item}</TransferList.Item>
      {/snippet}
    </TransferList.List>
    <TransferList.Empty>No items chosen</TransferList.Empty>
  </TransferList.Target>
</TransferList.Root>
