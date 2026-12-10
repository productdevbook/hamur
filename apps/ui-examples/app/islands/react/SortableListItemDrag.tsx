import { SortableList } from '@hamur/ui-react/sortable-list'

const tracks = ['Morning light', 'Slow river', 'Paper planes', 'Night shift']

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

export default function SortableListItemDragExample() {
  return (
    <div className="stack">
      <SortableList.Root className="sortable-list" defaultValue={tracks} dragActivator="item">
        <SortableList.List className="sortable-list-list" aria-label="Playlist">
          {(item: string) => (
            <SortableList.Item
              key={item}
              className="sortable-list-item sortable-list-draggable"
              value={item}
            >
              <SortableList.Handle className="sortable-list-handle">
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
