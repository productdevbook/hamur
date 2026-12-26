import {
  SwipeActions,
  SwipeActionsAction,
  SwipeActionsActions,
  SwipeActionsContent,
  SwipeActionsTrigger,
} from '@hamur/ui/solid/swipe-actions'

export default function SwipeActionsDemo() {
  return (
    <SwipeActions class="max-w-80">
      <SwipeActionsActions side="end">
        <SwipeActionsAction>Archive</SwipeActionsAction>
      </SwipeActionsActions>
      <SwipeActionsContent>
        <span class="font-medium">Team updates</span>
        <SwipeActionsTrigger side="end">Actions</SwipeActionsTrigger>
      </SwipeActionsContent>
    </SwipeActions>
  )
}
