import { createSignal } from 'solid-js'
import { SortableList } from '@hamur/ui-solid/sortable-list'

const initial = ['Ship it', 'Write tests', 'Review docs', 'Tag the release']

function GripIcon() {
  return (
    <svg class="sortable-list-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M9 5h.01M15 5h.01M9 12h.01M15 12h.01M9 19h.01M15 19h.01" />
    </svg>
  )
}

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
      <SortableList.Handle class="sortable-list-handle">
        <GripIcon />
      </SortableList.Handle>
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

export default function SortableListControlledExample() {
  const [value, setValue] = createSignal(initial)
  const [change, setChange] = createSignal('none yet')
  return (
    <div class="stack">
      <SortableList.Root
        class="sortable-list"
        value={value()}
        onValueChange={(next: string[], details) => {
          setValue(next)
          setChange(
            `${details.item} from ${details.from + 1} to ${details.to + 1} by ${details.reason}`,
          )
        }}
      >
        <SortableList.List class="sortable-list-list" aria-label="Release steps">
          {renderItem}
        </SortableList.List>
      </SortableList.Root>
      <div class="row">
        <button
          type="button"
          class="button sortable-list-reset"
          onClick={() => {
            setValue(initial)
            setChange('reset by the app')
          }}
        >
          Reset
        </button>
      </div>
      <p class="muted sortable-list-value">Order: {value().join(', ')}</p>
      <p class="muted sortable-list-change">Last change: {change()}</p>
    </div>
  )
}
