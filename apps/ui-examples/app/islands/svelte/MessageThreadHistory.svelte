<script lang="ts">
  import { InfiniteScroll } from '@hamur/ui-svelte/infinite-scroll'
  import { getMessageThreadRows, MessageThread } from '@hamur/ui-svelte/message-thread'
  import type { MessageThreadRootActions } from '@hamur/ui-svelte/message-thread'

  interface Message {
    id: number
    author: string
    text: string
    date: number
  }

  const PAGE = 20
  const PINNED = 45
  const authors = ['Ada', 'Grace', 'Linus']
  const lines = [
    'Pushed the fix, the build is running.',
    'Can you look at the failing test?',
    'It passes here. I will rerun it.',
    'Merged. Thanks for the quick review.',
  ]
  const start = Date.UTC(2026, 2, 8, 9)

  function makeMessages(from: number, to: number): Message[] {
    return Array.from({ length: to - from + 1 }, (_, index) => {
      const id = from + index
      return {
        id,
        author: authors[Math.floor(id / 3) % authors.length],
        text: id === PINNED ? 'Release notes are due on Friday.' : lines[id % lines.length],
        date: start + id * 47 * 60_000,
      }
    })
  }

  let messages = $state(makeMessages(41, 60))
  const threadHandle: { current: MessageThreadRootActions | null } = { current: null }
  const rows = $derived(
    getMessageThreadRows(messages, {
      getId: (message) => String(message.id),
      getAuthor: (message) => message.author,
      getDate: (message) => message.date,
      timeZone: 'UTC',
    }),
  )

  async function load() {
    const first = messages[0].id
    const older = await new Promise<Message[]>((resolve) =>
      setTimeout(() => resolve(makeMessages(Math.max(1, first - PAGE), first - 1)), 400),
    )
    messages = [...older, ...messages]
  }
</script>

<div class="stack">
  <button
    type="button"
    class="button"
    onclick={() => threadHandle.current?.scrollToMessage(String(PINNED), { focus: true })}
  >
    Show the pinned message
  </button>
  <InfiniteScroll.Root
    hasMore={false}
    hasMoreStart={messages[0].id > 1}
    itemCount={messages.length}
    onLoadMore={load}
  >
    <MessageThread.Root class="thread-box" locale="en-US" timeZone="UTC" actionsRef={threadHandle}>
      <MessageThread.Viewport class="thread-view" aria-label="Project history">
        <InfiniteScroll.Sentinel side="start" class="thread-edge">
          <InfiniteScroll.Loading>Loading older messages…</InfiniteScroll.Loading>
          <InfiniteScroll.End>This is the start of the conversation.</InfiniteScroll.End>
          <InfiniteScroll.Trigger class="button">Load older messages</InfiniteScroll.Trigger>
        </InfiniteScroll.Sentinel>
        <MessageThread.Content class="thread-content">
          {#each rows as row (row.key)}
            {#if row.type === 'date'}
              <MessageThread.DateSeparator class="thread-day" date={row.date} />
            {:else if row.type === 'message'}
              <MessageThread.Message
                class="thread-message"
                messageId={String(row.message.id)}
                groupStart={row.groupStart}
                groupEnd={row.groupEnd}
              >
                <MessageThread.Author class="thread-author">
                  {row.message.author}
                </MessageThread.Author>
                <MessageThread.Time class="thread-time" date={row.message.date} />
                <MessageThread.Body class="thread-body">{row.message.text}</MessageThread.Body>
              </MessageThread.Message>
            {/if}
          {/each}
        </MessageThread.Content>
      </MessageThread.Viewport>
      <MessageThread.JumpToEnd class="button thread-jump" />
      <MessageThread.Status />
    </MessageThread.Root>
  </InfiniteScroll.Root>
  <p class="muted">{messages.length} of 60 messages loaded</p>
</div>
