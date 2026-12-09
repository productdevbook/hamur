import { TransferList } from '@hamur/ui-solid/transfer-list'

const columns = ['Name', 'Email', 'Role', 'Team', 'Location', 'Last seen']

function renderColumn(column: string) {
  return (
    <TransferList.Item class="transfer-list-item" value={column}>
      <TransferList.ItemIndicator class="transfer-list-item-indicator">
        ✓
      </TransferList.ItemIndicator>
      <TransferList.ItemText class="transfer-list-item-text">{column}</TransferList.ItemText>
    </TransferList.Item>
  )
}

function ArrowIcon() {
  return (
    <svg class="transfer-list-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 19V5M6 11l6-6 6 6" />
    </svg>
  )
}

export default function TransferListReorderExample() {
  return (
    <div class="stack">
      <TransferList.Root
        class="transfer-list"
        aria-label="Table columns"
        items={columns}
        defaultValue={['Name', 'Email', 'Role']}
        reorderable
        allowDrag
      >
        <TransferList.Source class="transfer-list-side">
          <TransferList.Label class="transfer-list-label">Hidden</TransferList.Label>
          <TransferList.List class="transfer-list-list">{renderColumn}</TransferList.List>
          <TransferList.Empty class="transfer-list-empty">Every column is shown</TransferList.Empty>
        </TransferList.Source>
        <div class="transfer-list-actions">
          <TransferList.Action class="button" action="moveToTarget">
            Show
          </TransferList.Action>
          <TransferList.Action class="button" action="moveToSource">
            Hide
          </TransferList.Action>
        </div>
        <TransferList.Target class="transfer-list-side">
          <TransferList.Label class="transfer-list-label">Shown</TransferList.Label>
          <TransferList.List class="transfer-list-list">{renderColumn}</TransferList.List>
          <TransferList.Empty class="transfer-list-empty">No column is shown</TransferList.Empty>
        </TransferList.Target>
        <div class="transfer-list-order">
          <TransferList.Action class="button button-square" action="moveUp">
            <ArrowIcon />
          </TransferList.Action>
          <TransferList.Action class="button button-square transfer-list-down" action="moveDown">
            <ArrowIcon />
          </TransferList.Action>
        </div>
      </TransferList.Root>
      <p class="muted">
        Alt+↑ and Alt+↓ move the selected columns; drag a column to the other list or to a place in
        Shown.
      </p>
    </div>
  )
}
