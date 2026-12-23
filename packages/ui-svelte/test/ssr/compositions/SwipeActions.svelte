<script lang="ts">
  import { SwipeActions } from '../../../src/swipe-actions'
</script>

<SwipeActions.Root>
  <SwipeActions.Actions side="start">
    <SwipeActions.Action>Pin</SwipeActions.Action>
  </SwipeActions.Actions>
  <SwipeActions.Content>
    Report.pdf
    <SwipeActions.Trigger aria-label="More actions for Report.pdf">More</SwipeActions.Trigger>
  </SwipeActions.Content>
  <SwipeActions.Actions side="end">
    <SwipeActions.Action>Archive</SwipeActions.Action>
    <SwipeActions.Action fullSwipe>Delete</SwipeActions.Action>
  </SwipeActions.Actions>
</SwipeActions.Root>
