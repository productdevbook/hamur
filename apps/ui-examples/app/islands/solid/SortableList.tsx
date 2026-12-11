import { SortableList } from '@hamur/ui-solid/sortable-list'
import { play } from './_play'

const tasks = [
  'Plan the sprint',
  'Review pull requests',
  'Fix the flaky test',
  'Write the release notes',
  'Update the changelog',
]

function GripIcon() {
  return (
    <svg class="sortable-list-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" />
    </svg>
  )
}

function renderItem(item: string) {
  return (
    <SortableList.Item class="sortable-list-item" value={item} {...play('Item')}>
      <SortableList.Handle class="sortable-list-handle" {...play('Handle')}>
        <GripIcon />
      </SortableList.Handle>
      <span class="sortable-list-text">{item}</span>
    </SortableList.Item>
  )
}

export default function SortableListExample() {
  return (
    <div class="stack">
      <h3 id="sortable-list-today" class="sortable-list-heading">
        Today
      </h3>
      <SortableList.Root class="sortable-list" defaultValue={tasks} {...play('Root')}>
        <SortableList.List
          class="sortable-list-list"
          aria-labelledby="sortable-list-today"
          {...play('List')}
        >
          {renderItem}
        </SortableList.List>
      </SortableList.Root>
    </div>
  )
}
