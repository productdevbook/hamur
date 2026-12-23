import { useState } from 'react'
import { SwipeActions } from '@hamur/ui-react/swipe-actions'
import { play } from './_play'

export default function SwipeActionsControlledExample() {
  const [openSide, setOpenSide] = useState<'start' | 'end' | null>(null)
  const [reason, setReason] = useState('none')
  return (
    <div className="stack">
      <div className="swipe-actions-list">
        <SwipeActions.Root
          className="swipe-actions"
          openSide={openSide}
          onOpenSideChange={(side, details) => {
            setOpenSide(side)
            setReason(details.reason)
          }}
          {...play('Root')}
        >
          <SwipeActions.Actions side="start" className="swipe-actions-actions" {...play('Actions')}>
            <SwipeActions.Action className="swipe-actions-action" {...play('Action')}>
              Pin
            </SwipeActions.Action>
          </SwipeActions.Actions>
          <SwipeActions.Content className="swipe-actions-content" {...play('Content')}>
            <span className="swipe-actions-body">
              <span className="swipe-actions-name">Weekly summary</span>
              <span className="swipe-actions-detail">The app holds which side is open</span>
            </span>
            <SwipeActions.Trigger
              className="swipe-actions-trigger"
              aria-label="Actions for Weekly summary"
              {...play('Trigger')}
            >
              More
            </SwipeActions.Trigger>
          </SwipeActions.Content>
          <SwipeActions.Actions className="swipe-actions-actions" {...play('Actions')}>
            <SwipeActions.Action className="swipe-actions-action" {...play('Action')}>
              Archive
            </SwipeActions.Action>
          </SwipeActions.Actions>
        </SwipeActions.Root>
      </div>
      <div className="swipe-actions-bar">
        <button type="button" className="swipe-actions-button" onClick={() => setOpenSide('start')}>
          Show start
        </button>
        <button type="button" className="swipe-actions-button" onClick={() => setOpenSide('end')}>
          Show end
        </button>
      </div>
      <p className="muted">
        Open side: {openSide ?? 'none'}. Last reason: {reason}.
      </p>
    </div>
  )
}
