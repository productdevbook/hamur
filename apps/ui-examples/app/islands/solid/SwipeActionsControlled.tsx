import { createSignal } from 'solid-js'
import { SwipeActions } from '@hamur/ui-solid/swipe-actions'
import { play } from './_play'

export default function SwipeActionsControlledExample() {
  const [openSide, setOpenSide] = createSignal<'start' | 'end' | null>(null)
  const [reason, setReason] = createSignal('none')
  return (
    <div class="stack">
      <div class="swipe-actions-list">
        <SwipeActions.Root
          class="swipe-actions"
          openSide={openSide()}
          onOpenSideChange={(side, details) => {
            setOpenSide(side)
            setReason(details.reason)
          }}
          {...play('Root')}
        >
          <SwipeActions.Actions side="start" class="swipe-actions-actions" {...play('Actions')}>
            <SwipeActions.Action class="swipe-actions-action" {...play('Action')}>
              Pin
            </SwipeActions.Action>
          </SwipeActions.Actions>
          <SwipeActions.Content class="swipe-actions-content" {...play('Content')}>
            <span class="swipe-actions-body">
              <span class="swipe-actions-name">Weekly summary</span>
              <span class="swipe-actions-detail">The app holds which side is open</span>
            </span>
            <SwipeActions.Trigger
              class="swipe-actions-trigger"
              aria-label="Actions for Weekly summary"
              {...play('Trigger')}
            >
              More
            </SwipeActions.Trigger>
          </SwipeActions.Content>
          <SwipeActions.Actions class="swipe-actions-actions" {...play('Actions')}>
            <SwipeActions.Action class="swipe-actions-action" {...play('Action')}>
              Archive
            </SwipeActions.Action>
          </SwipeActions.Actions>
        </SwipeActions.Root>
      </div>
      <div class="swipe-actions-bar">
        <button type="button" class="swipe-actions-button" onClick={() => setOpenSide('start')}>
          Show start
        </button>
        <button type="button" class="swipe-actions-button" onClick={() => setOpenSide('end')}>
          Show end
        </button>
      </div>
      <p class="muted">
        Open side: {openSide() ?? 'none'}. Last reason: {reason()}.
      </p>
    </div>
  )
}
