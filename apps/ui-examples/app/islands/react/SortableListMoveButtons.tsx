import { SortableList } from '@hamur/ui-react/sortable-list'

const drinks = ['Espresso', 'Americano', 'Flat white', 'Cortado']

function UpIcon() {
  return (
    <svg
      className="sortable-list-icon"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M6 15l6-6 6 6" />
    </svg>
  )
}

function DownIcon() {
  return (
    <svg
      className="sortable-list-icon"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
  )
}

export default function SortableListMoveButtonsExample() {
  return (
    <div className="stack">
      <SortableList.Root className="sortable-list" defaultValue={drinks}>
        <SortableList.List className="sortable-list-list" aria-label="Drinks">
          {(item: string) => (
            <SortableList.Item key={item} className="sortable-list-item" value={item}>
              <span className="sortable-list-text">{item}</span>
              <SortableList.MoveButton className="sortable-list-move" to="previous">
                <UpIcon />
              </SortableList.MoveButton>
              <SortableList.MoveButton className="sortable-list-move" to="next">
                <DownIcon />
              </SortableList.MoveButton>
            </SortableList.Item>
          )}
        </SortableList.List>
      </SortableList.Root>
    </div>
  )
}
