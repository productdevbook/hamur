import { SortableList } from '@hamur/ui-react/sortable-list'
import { play } from '../play'

const tasks = [
  'Plan the sprint',
  'Review pull requests',
  'Fix the flaky test',
  'Write the release notes',
  'Update the changelog',
]

function GripIcon() {
  return (
    <svg
      className="sortable-list-icon"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" />
    </svg>
  )
}

export default function SortableListExample() {
  return (
    <div className="stack">
      <h3 id="sortable-list-today" className="sortable-list-heading">
        Today
      </h3>
      <SortableList.Root className="sortable-list" defaultValue={tasks} {...play('Root')}>
        <SortableList.List
          className="sortable-list-list"
          aria-labelledby="sortable-list-today"
          {...play('List')}
        >
          {(item: string) => (
            <SortableList.Item
              key={item}
              className="sortable-list-item"
              value={item}
              {...play('Item')}
            >
              <SortableList.Handle className="sortable-list-handle" {...play('Handle')}>
                <GripIcon />
              </SortableList.Handle>
              <span className="sortable-list-text">{item}</span>
            </SortableList.Item>
          )}
        </SortableList.List>
      </SortableList.Root>
    </div>
  )
}
