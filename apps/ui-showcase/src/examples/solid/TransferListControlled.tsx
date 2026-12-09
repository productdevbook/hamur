import { createSignal } from 'solid-js'
import { TransferList } from '@hamur/ui-solid/transfer-list'
import type {
  TransferListRootActions,
  TransferListRootChangeEventDetails,
} from '@hamur/ui-solid/transfer-list'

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
    <TransferList.Item class="transfer-list-item" value={reviewer}>
      <TransferList.ItemIndicator class="transfer-list-item-indicator">
        ✓
      </TransferList.ItemIndicator>
      <TransferList.ItemText class="transfer-list-item-text">
        {reviewer.away ? `${reviewer.name} (away)` : reviewer.name}
      </TransferList.ItemText>
    </TransferList.Item>
  )
}

export default function TransferListControlledExample() {
  const [value, setValue] = createSignal<Reviewer[]>([reviewers[1]])
  const [change, setChange] = createSignal('none yet')
  const actionsRef: { current: TransferListRootActions | null } = { current: null }
  return (
    <div class="stack">
      <TransferList.Root
        class="transfer-list"
        aria-label="Reviewers"
        items={reviewers}
        value={value()}
        onValueChange={(next: Reviewer[], details: TransferListRootChangeEventDetails) => {
          setValue(next)
          setChange(`${details.action} by ${details.reason}`)
        }}
        itemToStringLabel={nameOf}
        isItemEqualToValue={sameReviewer}
        isItemDisabled={(reviewer: Reviewer) => reviewer.away === true}
        actionsRef={actionsRef}
      >
        <TransferList.Source class="transfer-list-side">
          <TransferList.Label class="transfer-list-label">Team</TransferList.Label>
          <TransferList.List class="transfer-list-list">{renderReviewer}</TransferList.List>
          <TransferList.Empty class="transfer-list-empty">Everyone is reviewing</TransferList.Empty>
        </TransferList.Source>
        <div class="transfer-list-actions">
          <TransferList.Action class="button" action="moveToTarget">
            Add
          </TransferList.Action>
          <TransferList.Action class="button" action="moveToSource">
            Remove
          </TransferList.Action>
        </div>
        <TransferList.Target class="transfer-list-side">
          <TransferList.Label class="transfer-list-label">Reviewers</TransferList.Label>
          <TransferList.List class="transfer-list-list">{renderReviewer}</TransferList.List>
          <TransferList.Empty class="transfer-list-empty">No reviewer yet</TransferList.Empty>
        </TransferList.Target>
      </TransferList.Root>
      <div class="row">
        <button
          type="button"
          class="button transfer-list-everyone"
          onClick={() => actionsRef.current?.move('moveAllToTarget')}
        >
          Add everyone
        </button>
        <button type="button" class="button transfer-list-clear" onClick={() => setValue([])}>
          Clear
        </button>
      </div>
      <p class="muted transfer-list-value">Reviewers: {value().map(nameOf).join(', ') || 'none'}</p>
      <p class="muted transfer-list-change">Last change: {change()}</p>
    </div>
  )
}
