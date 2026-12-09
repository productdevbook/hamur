import * as React from 'react'
import { SortableList } from '@hamur/ui-react/sortable-list'

const initial = ['Ship it', 'Write tests', 'Review docs', 'Tag the release']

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

export default function SortableListControlledExample() {
  const [value, setValue] = React.useState(initial)
  const [change, setChange] = React.useState('none yet')
  return (
    <div className="stack">
      <SortableList.Root
        className="sortable-list"
        value={value}
        onValueChange={(next: string[], details: SortableList.Root.ChangeEventDetails<string>) => {
          setValue(next)
          setChange(
            `${details.item} from ${details.from + 1} to ${details.to + 1} by ${details.reason}`,
          )
        }}
      >
        <SortableList.List className="sortable-list-list" aria-label="Release steps">
          {(item: string) => (
            <SortableList.Item key={item} className="sortable-list-item" value={item}>
              <SortableList.Handle className="sortable-list-handle">
                <GripIcon />
              </SortableList.Handle>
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
      <div className="row">
        <button
          type="button"
          className="button sortable-list-reset"
          onClick={() => {
            setValue(initial)
            setChange('reset by the app')
          }}
        >
          Reset
        </button>
      </div>
      <p className="muted sortable-list-value">Order: {value.join(', ')}</p>
      <p className="muted sortable-list-change">Last change: {change}</p>
    </div>
  )
}
