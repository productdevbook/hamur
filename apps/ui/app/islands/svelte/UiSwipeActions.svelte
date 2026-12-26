<script lang="ts">
  import {
    SwipeActions,
    SwipeActionsAction,
    SwipeActionsActions,
    SwipeActionsContent,
    SwipeActionsTrigger,
  } from '@hamur/ui/svelte/swipe-actions/index.js'
</script>

<SwipeActions class="w-72 max-w-full">
  <SwipeActionsActions side="end">
    <SwipeActionsAction>Archive</SwipeActionsAction>
  </SwipeActionsActions>
  <SwipeActionsContent>
    <span class="font-medium">Team updates</span>
    <SwipeActionsTrigger side="end">Actions</SwipeActionsTrigger>
  </SwipeActionsContent>
</SwipeActions>
