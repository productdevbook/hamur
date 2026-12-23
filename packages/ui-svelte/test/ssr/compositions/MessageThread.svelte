<script lang="ts">
  import { MessageThread } from '../../../src/message-thread'

  const date = Date.UTC(2026, 0, 5, 9, 30)
</script>

<MessageThread.Root locale="en-US" timeZone="UTC">
  <MessageThread.Viewport aria-label="Conversation" renderBeforeHydration>
    <MessageThread.Content>
      <MessageThread.DateSeparator {date} />
      <MessageThread.Message messageId="a" own>
        <MessageThread.Author>Ada</MessageThread.Author>
        <MessageThread.Time {date} />
        <MessageThread.Body>Is the report ready?</MessageThread.Body>
      </MessageThread.Message>
      <MessageThread.UnreadMarker />
      <MessageThread.Message messageId="b" pending>
        <MessageThread.Author>Grace</MessageThread.Author>
        <MessageThread.Time {date} />
        <MessageThread.Body>Sending</MessageThread.Body>
        <MessageThread.Branches defaultBranch={1} branchCount={3}>
          <MessageThread.BranchPrevious>&lt;</MessageThread.BranchPrevious>
          <MessageThread.BranchCount />
          <MessageThread.BranchNext>&gt;</MessageThread.BranchNext>
        </MessageThread.Branches>
      </MessageThread.Message>
    </MessageThread.Content>
  </MessageThread.Viewport>
  <MessageThread.JumpToEnd />
  <MessageThread.Status />
</MessageThread.Root>
