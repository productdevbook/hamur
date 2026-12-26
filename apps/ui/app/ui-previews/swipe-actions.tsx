import {
  SwipeActions,
  SwipeActionsAction,
  SwipeActionsActions,
  SwipeActionsContent,
  SwipeActionsTrigger,
} from '@hamur/ui/react/swipe-actions'

export default function SwipeActionsDemo() {
  return (
    <SwipeActions className="w-72 max-w-full">
      <SwipeActionsActions side="end">
        <SwipeActionsAction>Archive</SwipeActionsAction>
      </SwipeActionsActions>
      <SwipeActionsContent>
        <span className="font-medium">Team updates</span>
        <SwipeActionsTrigger side="end">Actions</SwipeActionsTrigger>
      </SwipeActionsContent>
    </SwipeActions>
  )
}
