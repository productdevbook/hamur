import * as React from 'react'
import { TransferList } from '@hamur/ui-react/transfer-list'

interface Reviewer {
  id: string
  name: string
  away?: boolean
}

const reviewers: Reviewer[] = [
  { id: 'ada', name: 'Ada Lovelace' },
  { id: 'grace', name: 'Grace Hopper' },
  { id: 'alan', name: 'Alan Turing', away: true },
  { id: 'katherine', name: 'Katherine Johnson' },
  { id: 'edsger', name: 'Edsger Dijkstra' },
]

const nameOf = (reviewer: Reviewer) => reviewer.name
const sameReviewer = (item: Reviewer, value: Reviewer) => item.id === value.id

function renderReviewer(reviewer: Reviewer) {
  return (
    <TransferList.Item key={reviewer.id} className="transfer-list-item" value={reviewer}>
      <TransferList.ItemIndicator className="transfer-list-item-indicator">
        ✓
      </TransferList.ItemIndicator>
      <TransferList.ItemText className="transfer-list-item-text">
        {reviewer.away ? `${reviewer.name} (away)` : reviewer.name}
      </TransferList.ItemText>
    </TransferList.Item>
  )
}

export default function TransferListControlledExample() {
  const [value, setValue] = React.useState<Reviewer[]>([reviewers[1]])
  const [change, setChange] = React.useState('none yet')
  const actionsRef = React.useRef<TransferList.Root.Actions>(null)
  return (
    <div className="stack">
      <TransferList.Root
        className="transfer-list"
        aria-label="Reviewers"
        items={reviewers}
        value={value}
        onValueChange={(next: Reviewer[], details: TransferList.Root.ChangeEventDetails) => {
          setValue(next)
          setChange(`${details.action} by ${details.reason}`)
        }}
        itemToStringLabel={nameOf}
        isItemEqualToValue={sameReviewer}
        isItemDisabled={(reviewer: Reviewer) => reviewer.away === true}
        actionsRef={actionsRef}
      >
        <TransferList.Source className="transfer-list-side">
          <TransferList.Label className="transfer-list-label">Team</TransferList.Label>
          <TransferList.List className="transfer-list-list">{renderReviewer}</TransferList.List>
          <TransferList.Empty className="transfer-list-empty">
            Everyone is reviewing
          </TransferList.Empty>
        </TransferList.Source>
        <div className="transfer-list-actions">
          <TransferList.Action className="button" action="moveToTarget">
            Add
          </TransferList.Action>
          <TransferList.Action className="button" action="moveToSource">
            Remove
          </TransferList.Action>
        </div>
        <TransferList.Target className="transfer-list-side">
          <TransferList.Label className="transfer-list-label">Reviewers</TransferList.Label>
          <TransferList.List className="transfer-list-list">{renderReviewer}</TransferList.List>
          <TransferList.Empty className="transfer-list-empty">No reviewer yet</TransferList.Empty>
        </TransferList.Target>
      </TransferList.Root>
      <div className="row">
        <button
          type="button"
          className="button transfer-list-everyone"
          onClick={() => actionsRef.current?.move('moveAllToTarget')}
        >
          Add everyone
        </button>
        <button type="button" className="button transfer-list-clear" onClick={() => setValue([])}>
          Clear
        </button>
      </div>
      <p className="muted transfer-list-value">
        Reviewers: {value.map(nameOf).join(', ') || 'none'}
      </p>
      <p className="muted transfer-list-change">Last change: {change}</p>
    </div>
  )
}
