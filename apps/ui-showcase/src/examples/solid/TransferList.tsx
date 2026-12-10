import { TransferList } from '@hamur/ui-solid/transfer-list'
import { play } from '../play'

const upgrades = [
  'Leather seats',
  'Front seat warmers',
  'Rear bike rack',
  'Rear seat warmers',
  'Sunroof',
  'Tow hitch',
]

function ChevronsIcon() {
  return (
    <svg class="transfer-list-icon" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M6 7l5 5-5 5M13 7l5 5-5 5" />
    </svg>
  )
}

function renderUpgrade(item: string) {
  return (
    <TransferList.Item class="transfer-list-item" value={item} {...play('Item')}>
      <TransferList.ItemIndicator class="transfer-list-item-indicator" {...play('ItemIndicator')}>
        ✓
      </TransferList.ItemIndicator>
      <TransferList.ItemText class="transfer-list-item-text" {...play('ItemText')}>
        {item}
      </TransferList.ItemText>
    </TransferList.Item>
  )
}

export default function TransferListExample() {
  return (
    <div class="stack">
      <h3 id="transfer-list-upgrades" class="transfer-list-heading">
        Upgrades
      </h3>
      <TransferList.Root
        class="transfer-list"
        aria-labelledby="transfer-list-upgrades"
        items={upgrades}
        {...play('Root')}
      >
        <TransferList.Source class="transfer-list-side" {...play('Source')}>
          <TransferList.Label class="transfer-list-label" {...play('Label')}>
            Available
          </TransferList.Label>
          <TransferList.List class="transfer-list-list" {...play('List')}>
            {renderUpgrade}
          </TransferList.List>
          <TransferList.Empty class="transfer-list-empty" {...play('Empty')}>
            Every upgrade is chosen
          </TransferList.Empty>
        </TransferList.Source>
        <div class="transfer-list-actions">
          <TransferList.Action class="button" action="moveToTarget" {...play('Action')}>
            Add
          </TransferList.Action>
          <TransferList.Action
            class="button button-square"
            action="moveAllToTarget"
            {...play('Action')}
          >
            <ChevronsIcon />
          </TransferList.Action>
          <TransferList.Action class="button" action="moveToSource" {...play('Action')}>
            Remove
          </TransferList.Action>
          <TransferList.Action
            class="button button-square transfer-list-back"
            action="moveAllToSource"
            {...play('Action')}
          >
            <ChevronsIcon />
          </TransferList.Action>
        </div>
        <TransferList.Target class="transfer-list-side" {...play('Target')}>
          <TransferList.Label class="transfer-list-label" {...play('Label')}>
            Chosen
          </TransferList.Label>
          <TransferList.List class="transfer-list-list" {...play('List')}>
            {renderUpgrade}
          </TransferList.List>
          <TransferList.Empty class="transfer-list-empty" {...play('Empty')}>
            No upgrades chosen
          </TransferList.Empty>
        </TransferList.Target>
      </TransferList.Root>
      <p class="muted">
        Enter moves the selected upgrades, or the focused one, to the other list; Delete moves them
        back.
      </p>
    </div>
  )
}
