import { TransferList } from '@hamur/ui-react/transfer-list'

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

function renderCity(city: string) {
  return (
    <TransferList.Item key={city} className="transfer-list-item" value={city}>
      <TransferList.ItemIndicator className="transfer-list-item-indicator">
        ✓
      </TransferList.ItemIndicator>
      <TransferList.ItemText className="transfer-list-item-text">{city}</TransferList.ItemText>
    </TransferList.Item>
  )
}

export default function TransferListFilterExample() {
  return (
    <TransferList.Root
      className="transfer-list"
      aria-label="Office cities"
      items={cities}
      defaultValue={['Lisbon']}
    >
      <TransferList.Source className="transfer-list-side">
        <TransferList.Label className="transfer-list-label">Available</TransferList.Label>
        <TransferList.Filter
          className="input transfer-list-filter"
          aria-label="Filter available"
          placeholder="Filter"
        />
        <TransferList.List className="transfer-list-list">{renderCity}</TransferList.List>
        <TransferList.Empty className="transfer-list-empty">No city to show</TransferList.Empty>
      </TransferList.Source>
      <div className="transfer-list-actions">
        <TransferList.Action className="button" action="moveToTarget">
          Add
        </TransferList.Action>
        <TransferList.Action className="button" action="moveAllToTarget">
          Add shown
        </TransferList.Action>
        <TransferList.Action className="button" action="moveToSource">
          Remove
        </TransferList.Action>
        <TransferList.Action className="button" action="moveAllToSource">
          Remove shown
        </TransferList.Action>
      </div>
      <TransferList.Target className="transfer-list-side">
        <TransferList.Label className="transfer-list-label">Chosen</TransferList.Label>
        <TransferList.Filter
          className="input transfer-list-filter"
          aria-label="Filter chosen"
          placeholder="Filter"
        />
        <TransferList.List className="transfer-list-list">{renderCity}</TransferList.List>
        <TransferList.Empty className="transfer-list-empty">No city to show</TransferList.Empty>
      </TransferList.Target>
    </TransferList.Root>
  )
}
