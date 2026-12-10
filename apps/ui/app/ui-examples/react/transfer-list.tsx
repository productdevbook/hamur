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
} from '@/components/ui/transfer-list'

const upgrades = ['Leather seats', 'Front seat warmers', 'Rear bike rack', 'Sunroof']
const actions = ['moveAllToTarget', 'moveToTarget', 'moveToSource', 'moveAllToSource'] as const

function renderItem(item: string) {
  return (
    <TransferListItem key={item} value={item}>
      <TransferListItemText>{item}</TransferListItemText>
      <TransferListItemIndicator keepMounted />
    </TransferListItem>
  )
}

export default function TransferListDemo() {
  return (
    <TransferList aria-label="Upgrades" items={upgrades} defaultValue={['Rear bike rack']}>
      <TransferListSource>
        <TransferListLabel>Available</TransferListLabel>
        <TransferListList defaultSelection={['Sunroof']}>{renderItem}</TransferListList>
        <TransferListEmpty>No upgrades available</TransferListEmpty>
      </TransferListSource>
      <TransferListActions>
        {actions.map((action) => (
          <TransferListAction key={action} action={action} />
        ))}
      </TransferListActions>
      <TransferListTarget>
        <TransferListLabel>Chosen</TransferListLabel>
        <TransferListList>{renderItem}</TransferListList>
        <TransferListEmpty>No upgrades chosen</TransferListEmpty>
      </TransferListTarget>
    </TransferList>
  )
}
