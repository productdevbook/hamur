<script lang="ts">
  import { Virtualizer } from '@hamur/ui-svelte/virtualizer'
  import { play } from '../play'

  const levels = ['info', 'warn', 'info', 'error']
  const messages = [
    'Build started',
    'Restored 214 files from the cache of the previous run',
    'Tests passed',
    'The bundle grew by 1.2 kB; the largest chunk is still the date picker, which pulls in its calendar grid and the locale tables',
    'Deployed the preview',
    'Retrying the upload after a timeout from the storage service, attempt 2 of 3',
    'Lint found no problems',
  ]
  const entries = Array.from({ length: 10000 }, (_, index) => index + 1)
  let range = $state({ start: 0, end: 15 })
</script>

<div class="stack">
  <Virtualizer
    class="virtualizer-list" style="height: 280px"
    role="list"
    aria-label="Build log"
    tabindex={0}
    items={entries}
    estimatedItemHeight={52}
    {...play('Virtualizer', { onRangeChange: (next: { start: number; end: number }) => (range = next) })}
  >
    {#snippet children(entry: number, _index: number, props: Record<string | symbol, any>)}
      <div {...props} role="listitem" class="virtualizer-row">
        <span class="virtualizer-row-meta">#{entry} · {levels[entry % levels.length]}</span>
        <span>{messages[entry % messages.length]}</span>
        {#if entry % 3 === 0}
          <span class="virtualizer-row-meta">Took {(entry % 90) + 10} ms</span>
        {/if}
      </div>
    {/snippet}
  </Virtualizer>
  <p class="muted">Rendered rows {range.start + 1} to {range.end} of 10,000</p>
</div>
