import { TransferList } from '@hamur/ui-react/transfer-list'
import { play } from './_play'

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
    <svg
      className="transfer-list-icon"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M6 7l5 5-5 5M13 7l5 5-5 5" />
    </svg>
  )
}

export default function TransferListExample() {
  return (
    <div className="stack">
      <h3 id="transfer-list-upgrades" className="transfer-list-heading">
        Upgrades
      </h3>
      <TransferList.Root
        className="transfer-list"
        aria-labelledby="transfer-list-upgrades"
        items={upgrades}
        {...play('Root')}
      >
        <TransferList.Source className="transfer-list-side" {...play('Source')}>
          <TransferList.Label className="transfer-list-label" {...play('Label')}>
            Available
          </TransferList.Label>
          <TransferList.List className="transfer-list-list" {...play('List')}>
            {(item: string) => (
              <TransferList.Item
                key={item}
                className="transfer-list-item"
                value={item}
                {...play('Item')}
              >
                <TransferList.ItemIndicator
                  className="transfer-list-item-indicator"
                  {...play('ItemIndicator')}
                >
                  ✓
                </TransferList.ItemIndicator>
                <TransferList.ItemText className="transfer-list-item-text" {...play('ItemText')}>
                  {item}
                </TransferList.ItemText>
              </TransferList.Item>
            )}
          </TransferList.List>
          <TransferList.Empty className="transfer-list-empty" {...play('Empty')}>
            Every upgrade is chosen
          </TransferList.Empty>
        </TransferList.Source>
        <div className="transfer-list-actions">
          <TransferList.Action className="button" action="moveToTarget" {...play('Action')}>
            Add
          </TransferList.Action>
          <TransferList.Action
            className="button button-square"
            action="moveAllToTarget"
            {...play('Action')}
          >
            <ChevronsIcon />
          </TransferList.Action>
          <TransferList.Action className="button" action="moveToSource" {...play('Action')}>
            Remove
          </TransferList.Action>
          <TransferList.Action
            className="button button-square transfer-list-back"
            action="moveAllToSource"
            {...play('Action')}
          >
            <ChevronsIcon />
          </TransferList.Action>
        </div>
        <TransferList.Target className="transfer-list-side" {...play('Target')}>
          <TransferList.Label className="transfer-list-label" {...play('Label')}>
            Chosen
          </TransferList.Label>
          <TransferList.List className="transfer-list-list" {...play('List')}>
            {(item: string) => (
              <TransferList.Item
                key={item}
                className="transfer-list-item"
                value={item}
                {...play('Item')}
              >
                <TransferList.ItemIndicator
                  className="transfer-list-item-indicator"
                  {...play('ItemIndicator')}
                >
                  ✓
                </TransferList.ItemIndicator>
                <TransferList.ItemText className="transfer-list-item-text" {...play('ItemText')}>
                  {item}
                </TransferList.ItemText>
              </TransferList.Item>
            )}
          </TransferList.List>
          <TransferList.Empty className="transfer-list-empty" {...play('Empty')}>
            No upgrades chosen
          </TransferList.Empty>
        </TransferList.Target>
      </TransferList.Root>
      <p className="muted">
        Enter moves the selected upgrades, or the focused one, to the other list; Delete moves them
        back.
      </p>
    </div>
  )
}
