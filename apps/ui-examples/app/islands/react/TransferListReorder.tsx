import { TransferList } from '@hamur/ui-react/transfer-list'

const columns = ['Name', 'Email', 'Role', 'Team', 'Location', 'Last seen']

function renderColumn(column: string) {
  return (
    <TransferList.Item key={column} className="transfer-list-item" value={column}>
      <TransferList.ItemIndicator className="transfer-list-item-indicator">
        ✓
      </TransferList.ItemIndicator>
      <TransferList.ItemText className="transfer-list-item-text">{column}</TransferList.ItemText>
    </TransferList.Item>
  )
}

function ArrowIcon() {
  return (
    <svg
      className="transfer-list-icon"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M12 19V5M6 11l6-6 6 6" />
    </svg>
  )
}

export default function TransferListReorderExample() {
  return (
    <div className="stack">
      <TransferList.Root
        className="transfer-list"
        aria-label="Table columns"
        items={columns}
        defaultValue={['Name', 'Email', 'Role']}
        reorderable
        allowDrag
      >
        <TransferList.Source className="transfer-list-side">
          <TransferList.Label className="transfer-list-label">Hidden</TransferList.Label>
          <TransferList.List className="transfer-list-list">{renderColumn}</TransferList.List>
          <TransferList.Empty className="transfer-list-empty">
            Every column is shown
          </TransferList.Empty>
        </TransferList.Source>
        <div className="transfer-list-actions">
          <TransferList.Action className="button" action="moveToTarget">
            Show
          </TransferList.Action>
          <TransferList.Action className="button" action="moveToSource">
            Hide
          </TransferList.Action>
        </div>
        <TransferList.Target className="transfer-list-side">
          <TransferList.Label className="transfer-list-label">Shown</TransferList.Label>
          <TransferList.List className="transfer-list-list">{renderColumn}</TransferList.List>
          <TransferList.Empty className="transfer-list-empty">
            No column is shown
          </TransferList.Empty>
        </TransferList.Target>
        <div className="transfer-list-order">
          <TransferList.Action className="button button-square" action="moveUp">
            <ArrowIcon />
          </TransferList.Action>
          <TransferList.Action
            className="button button-square transfer-list-down"
            action="moveDown"
          >
            <ArrowIcon />
          </TransferList.Action>
        </div>
      </TransferList.Root>
      <p className="muted">
        Alt+↑ and Alt+↓ move the selected columns; drag a column to the other list or to a place in
        Shown.
      </p>
    </div>
  )
}
