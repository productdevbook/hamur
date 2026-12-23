<script lang="ts">
  import { SwipeActions } from '@hamur/ui-svelte/swipe-actions'
  import type { SwipeActionsOpenSideChangeEventDetails } from '@hamur/ui-core'
  import { play } from './_play'

  let openSide = $state<'start' | 'end' | null>(null)
  let reason = $state('none')

  function change(side: 'start' | 'end' | null, details: SwipeActionsOpenSideChangeEventDetails) {
    openSide = side
    reason = details.reason
  }
</script>

<div class="stack">
<div class="swipe-actions-list">
  <SwipeActions.Root
    class="swipe-actions"
    {openSide}
    onOpenSideChange={change}
    {...play('Root')}
  >
    <SwipeActions.Actions side="start" class="swipe-actions-actions" {...play('Actions')}>
      <SwipeActions.Action class="swipe-actions-action" {...play('Action')}>Pin</SwipeActions.Action>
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
      <SwipeActions.Action class="swipe-actions-action" {...play('Action')}>Archive</SwipeActions.Action>
    </SwipeActions.Actions>
  </SwipeActions.Root>
</div>
<div class="swipe-actions-bar">
  <button type="button" class="swipe-actions-button" onclick={() => (openSide = 'start')}>
    Show start
  </button>
  <button type="button" class="swipe-actions-button" onclick={() => (openSide = 'end')}>
    Show end
  </button>
</div>
<p class="muted">Open side: {openSide ?? 'none'}. Last reason: {reason}.</p>
</div>
