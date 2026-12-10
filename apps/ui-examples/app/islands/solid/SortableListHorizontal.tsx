import { SortableList } from '@hamur/ui-solid/sortable-list'

const stages = ['Draft', 'Review', 'Approve', 'Publish']

function GripIcon() {
  return (
    <svg class="sortable-list-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" />
    </svg>
  )
}

function renderItem(item: string) {
  return (
    <SortableList.Item class="sortable-list-item" value={item}>
      <SortableList.Handle class="sortable-list-handle">
        <GripIcon />
      </SortableList.Handle>
      <span class="sortable-list-text">{item}</span>
    </SortableList.Item>
  )
}

export default function SortableListHorizontalExample() {
  return (
    <div class="stack">
      <SortableList.Root class="sortable-list" defaultValue={stages} orientation="horizontal">
        <SortableList.List class="sortable-list-list" aria-label="Stages">
          {renderItem}
        </SortableList.List>
      </SortableList.Root>
    </div>
  )
}
