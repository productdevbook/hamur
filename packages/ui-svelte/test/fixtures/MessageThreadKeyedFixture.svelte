<script lang="ts">
  import { MessageThread } from '../../src/message-thread'

  let { ids }: { ids: number[] } = $props()
</script>

<MessageThread.Root locale="en-US" timeZone="UTC">
  <MessageThread.Viewport
    data-testid="viewport"
    aria-label="Conversation"
    style="height: 200px; width: 300px; overflow: auto"
  >
    <MessageThread.Content>
      {#each ids as id (id)}
        <MessageThread.Message
          data-testid="message-{id}"
          messageId={String(id)}
          style="height: 40px; overflow: hidden"
        >
          <MessageThread.Author>Grace</MessageThread.Author>
          <MessageThread.Body>Text {id}</MessageThread.Body>
        </MessageThread.Message>
      {/each}
    </MessageThread.Content>
  </MessageThread.Viewport>
  <MessageThread.JumpToEnd />
  <MessageThread.Status />
</MessageThread.Root>
