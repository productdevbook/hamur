import { Component } from '@angular/core'
import {
  SwipeActions,
  SwipeActionsAction,
  SwipeActionsActions,
  SwipeActionsContent,
  SwipeActionsTrigger,
} from '@hamur/ui/angular/swipe-actions/swipe-actions'

@Component({
  selector: 'ui-swipe-actions-demo',
  imports: [
    SwipeActions,
    SwipeActionsAction,
    SwipeActionsActions,
    SwipeActionsContent,
    SwipeActionsTrigger,
  ],
  template: `
    <div uiSwipeActions class="w-72 max-w-full">
      <div uiSwipeActionsActions side="end">
        <button uiSwipeActionsAction>Archive</button>
      </div>
      <div uiSwipeActionsContent>
        <span class="font-medium">Team updates</span>
        <button uiSwipeActionsTrigger side="end">Actions</button>
      </div>
    </div>
  `,
})
export default class Example {}
