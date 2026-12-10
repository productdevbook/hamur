<script lang="ts">
  import { onMount } from 'svelte'
  import { InfiniteScroll } from '@hamur/ui-svelte/infinite-scroll'
  import { play } from '../play'

  interface Message {
    id: number
    author: string
    text: string
  }

  const authors = ['Ada', 'Grace', 'Linus']
  const lines = [
    'Pushed the fix, the build is running.',
    'Can you look at the failing test?',
    'It passes here. I will rerun it.',
    'Merged. Thanks for the quick review.',
  ]

  function makeMessages(from: number, to: number): Message[] {
    return Array.from({ length: to - from + 1 }, (_, index) => {
      const id = from + index
      return { id, author: authors[id % authors.length], text: lines[id % lines.length] }
    })
  }

  let messages = $state(makeMessages(31, 40))
  let scroller = $state<HTMLElement | null>(null)

  onMount(() => {
    if (scroller) scroller.scrollTop = scroller.scrollHeight
  })

  async function load() {
    const first = messages[0].id
    const older = await new Promise<Message[]>((resolve) =>
      setTimeout(() => resolve(makeMessages(Math.max(1, first - 10), first - 1)), 400),
    )
    messages = [...older, ...messages]
  }
</script>

<div class="stack">
  <InfiniteScroll.Root
    class="infinite-scroll"
    hasMore={false}
    hasMoreStart={messages[0].id > 1}
    {...play('Root', { onLoadMore: load })}
  >
    <div bind:this={scroller} class="infinite-scroll-scroller">
      <InfiniteScroll.Sentinel side="start" class="infinite-scroll-edge" {...play('Sentinel')}>
        <InfiniteScroll.Loading class="infinite-scroll-status" {...play('Loading')}>
          Loading older messages…
        </InfiniteScroll.Loading>
        <InfiniteScroll.End class="infinite-scroll-status" {...play('End')}>
          This is the start of the conversation.
        </InfiniteScroll.End>
      </InfiniteScroll.Sentinel>
      <InfiniteScroll.Feed class="infinite-scroll-feed" aria-label="Messages" {...play('Feed')}>
        {#each messages as message, index (message.id)}
          <InfiniteScroll.Article
            class="infinite-scroll-article"
            {index}
            aria-labelledby={`infinite-scroll-start-${message.id}`}
            {...play('Article')}
          >
            <h4 id={`infinite-scroll-start-${message.id}`} class="infinite-scroll-title">
              {message.author} · #{message.id}
            </h4>
            <p class="infinite-scroll-body">{message.text}</p>
          </InfiniteScroll.Article>
        {/each}
      </InfiniteScroll.Feed>
    </div>
  </InfiniteScroll.Root>
  <p class="muted">{messages.length} of 40 messages loaded</p>
</div>
