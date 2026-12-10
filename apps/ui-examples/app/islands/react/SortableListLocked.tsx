import { SortableList } from '@hamur/ui-react/sortable-list'

const sections = ['Cover', 'Introduction', 'Method', 'Results', 'Appendix']
const locked = new Set(['Cover', 'Appendix'])
const canMove = ({ to, value }: { to: number; value: readonly string[] }) => !locked.has(value[to])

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

export default function SortableListLockedExample() {
  return (
    <div className="stack">
      <SortableList.Root className="sortable-list" defaultValue={sections} canMove={canMove}>
        <SortableList.List className="sortable-list-list" aria-label="Sections">
          {(item: string) => (
            <SortableList.Item
              key={item}
              className="sortable-list-item"
              value={item}
              disabled={locked.has(item)}
            >
              <SortableList.Handle className="sortable-list-handle">
                <GripIcon />
              </SortableList.Handle>
              <span className="sortable-list-text">{item}</span>
              {locked.has(item) ? <span className="sortable-list-fixed">fixed</span> : null}
            </SortableList.Item>
          )}
        </SortableList.List>
      </SortableList.Root>
    </div>
  )
}
