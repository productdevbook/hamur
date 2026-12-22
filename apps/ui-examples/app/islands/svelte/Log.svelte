<script lang="ts">
  import { Log } from '@hamur/ui-svelte/log'
  import { play } from './_play'

  const steps = [
    'Resolving packages',
    'Restored 214 files from the cache of the previous run',
    'Compiling src',
    'Running tests',
    'Bundling for the browser',
    'Uploading the preview',
  ]
  const time = (index: number) =>
    `12:${String(Math.floor(index / 60)).padStart(2, '0')}:${String(index % 60).padStart(2, '0')}`
  const added = (count: number) => (count === 1 ? '1 new line' : `${count} new lines`)

  let count = $state(24)
  let following = $state(true)
</script>

<div class="stack">
  <Log.Root
    class="log-box"
    announce="count"
    labels={{ added }}
    {following}
    {...play('Root', { onFollowingChange: (next: boolean) => (following = next) })}
  >
    <Log.Viewport
      class="log-viewport log-mono"
      aria-label="Build output"
      renderBeforeHydration
      {...play('Viewport')}
    >
      <Log.Content {...play('Content')}>
        {#each { length: count }, index (index)}
          <Log.Item class="log-line" {...play('Item')}>
            <span class="log-time">{time(index)}</span> {steps[index % steps.length]}
          </Log.Item>
        {/each}
      </Log.Content>
    </Log.Viewport>
    <Log.JumpToEnd class="button log-jump" {...play('JumpToEnd')} />
    <Log.Status {...play('Status')} />
  </Log.Root>
  <div class="row">
    <button type="button" class="button" onclick={() => (count += 5)}>Add 5 lines</button>
    <button type="button" class="button" onclick={() => (following = !following)}>
      {following ? 'Pause' : 'Follow'}
    </button>
  </div>
  <p class="muted">{count} lines, {following ? 'following the end' : 'paused'}</p>
</div>
