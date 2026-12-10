import { SortableList } from '@hamur/ui-solid/sortable-list'

const drinks = ['Espresso', 'Americano', 'Flat white', 'Cortado']

function UpIcon() {
  return (
    <svg class="sortable-list-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 15l6-6 6 6" />
    </svg>
  )
}

function DownIcon() {
  return (
    <svg class="sortable-list-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 9l6 6 6-6" />
    </svg>
  )
}

function renderItem(item: string) {
  return (
    <SortableList.Item class="sortable-list-item" value={item}>
      <span class="sortable-list-text">{item}</span>
      <SortableList.MoveButton class="sortable-list-move" to="previous">
        <UpIcon />
      </SortableList.MoveButton>
      <SortableList.MoveButton class="sortable-list-move" to="next">
        <DownIcon />
      </SortableList.MoveButton>
    </SortableList.Item>
  )
}

export default function SortableListMoveButtonsExample() {
  return (
    <div class="stack">
      <SortableList.Root class="sortable-list" defaultValue={drinks}>
        <SortableList.List class="sortable-list-list" aria-label="Drinks">
          {renderItem}
        </SortableList.List>
      </SortableList.Root>
    </div>
  )
}
