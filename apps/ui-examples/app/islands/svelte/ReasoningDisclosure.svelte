<script lang="ts">
  import { onDestroy } from 'svelte'
  import { ReasoningDisclosure } from '@hamur/ui-svelte/reasoning-disclosure'
  import { play } from './_play'

  type Status = 'running' | 'done' | 'error'

  const steps = [
    'Reading the question.',
    'It asks why the nightly build is slow.',
    'The log shows that the cache was not restored.',
    'The cache key includes the date, so it changes every night.',
    'A key made from the lockfile would be restored.',
    'Checking that nothing else reads the date.',
    'Writing the answer.',
  ]
  const labels = { running: 'Thinking', done: 'Thought for', error: 'Stopped after' }

  let run = $state(0)
  let status = $state<Status>('done')
  let written = $state(steps.length)
  let timer: ReturnType<typeof setInterval> | undefined
  onDestroy(() => clearInterval(timer))

  function start(outcome: Status) {
    clearInterval(timer)
    const last = outcome === 'error' ? 4 : steps.length
    run += 1
    status = 'running'
    written = 0
    timer = setInterval(() => {
      written += 1
      if (written === last) {
        clearInterval(timer)
        status = outcome
      }
    }, 700)
  }
</script>

<div class="stack">
  {#key run}
    <ReasoningDisclosure.Root
      class="reasoning-box"
      {status}
      duration={run === 0 ? 12000 : undefined}
      {...play('Root')}
    >
      <ReasoningDisclosure.Trigger class="reasoning-trigger" {...play('Trigger')}>
        <span class="reasoning-label">{labels[status]}</span>{' '}
        <ReasoningDisclosure.Time class="reasoning-time" {...play('Time')} />
      </ReasoningDisclosure.Trigger>
      <ReasoningDisclosure.Panel class="reasoning-panel" {...play('Panel')}>
        <ReasoningDisclosure.Viewport class="reasoning-viewport" {...play('Viewport')}>
          {#each steps.slice(0, written) as step (step)}
            <p class="reasoning-step">{step}</p>
          {/each}
        </ReasoningDisclosure.Viewport>
      </ReasoningDisclosure.Panel>
      <ReasoningDisclosure.Status {...play('Status')} />
    </ReasoningDisclosure.Root>
  {/key}
  <div class="row">
    <button type="button" class="button" onclick={() => start('done')}>Run</button>
    <button type="button" class="button" onclick={() => start('error')}>Run and fail</button>
  </div>
</div>
