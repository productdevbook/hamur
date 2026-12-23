<script lang="ts">
  import { Log } from '@hamur/ui-svelte/log'
  import { Virtualizer } from '@hamur/ui-svelte/virtualizer'

  const TOTAL = 1000
  const PAGE = 30
  const people = ['Ada', 'Grace']
  const lines = [
    'Did the nightly build pass?',
    'Yes, all green.',
    'The flaky upload test failed once, then passed on the retry. I opened an issue so we stop ignoring it.',
    'Thanks!',
    'Can you look at the preview before the review this afternoon?',
  ]
  const range = (first: number, last: number) =>
    Array.from({ length: last - first + 1 }, (_, index) => first + index)
  let messages = $state(range(TOTAL - PAGE + 1, TOTAL))
  let viewport = $state<HTMLDivElement | null>(null)
  function loadOlder() {
    const first = messages[0]
    if (first > 1) messages = [...range(Math.max(1, first - PAGE), first - 1), ...messages]
  }
</script>

<div class="stack">
  <Log.Root class="log-box">
    <Log.Viewport
      bind:ref={viewport}
      class="virtualizer-chat"
      style="height: 300px"
      aria-label="Messages"
    >
      <Log.Content>
        <Virtualizer
          anchor="end"
          items={messages}
          itemHeight={68}
          scrollElement={viewport}
          onStartReached={loadOlder}
        >
          {#snippet children(id: number, _index: number, props: Record<string | symbol, any>)}
            <Log.Item {...props} class="virtualizer-message" data-author={people[id % 2]}>
              <span class="virtualizer-row-meta">{people[id % 2]} · #{id}</span>
              <span>{lines[id % lines.length]}</span>
            </Log.Item>
          {/snippet}
        </Virtualizer>
      </Log.Content>
    </Log.Viewport>
    <Log.JumpToEnd class="button log-jump" />
    <Log.Status />
  </Log.Root>
  <p class="muted">Loaded {messages.length} of {TOTAL.toLocaleString('en-US')} messages</p>
</div>
