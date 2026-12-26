import {
  SwipeActions,
  SwipeActionsAction,
  SwipeActionsActions,
  SwipeActionsContent,
  SwipeActionsTrigger,
} from '@hamur/ui/solid/swipe-actions'

export default function SwipeActionsDemo() {
  return (
    <SwipeActions class="w-72 max-w-full">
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
