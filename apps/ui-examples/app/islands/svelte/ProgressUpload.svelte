<script lang="ts">
  import { Progress } from '@hamur/ui-svelte/progress'
  import { play } from './_play'

  let value = $state(0)
  let running = $state(false)
  let timer: ReturnType<typeof setInterval> | undefined

  function stop() {
    clearInterval(timer)
    running = false
  }

  function press() {
    if (running) return stop()
    if (value >= 100) value = 0
    running = true
    timer = setInterval(() => {
      value = Math.min(100, value + 10)
      if (value >= 100) stop()
    }, 250)
  }

  $effect(() => () => clearInterval(timer))
</script>

<div class="stack">
  <Progress.Root class="range" {value} aria-label="report.pdf" {...play('Root')}>
    <div class="range-head">
      <Progress.Label {...play('Label')}>report.pdf</Progress.Label>
      <Progress.Value class="muted" {...play('Value')} />
    </div>
    <Progress.Track class="range-track" {...play('Track')}>
      <Progress.Indicator class="range-fill" {...play('Indicator')} />
    </Progress.Track>
  </Progress.Root>
  <div class="row">
    <button type="button" class="button" onclick={press}>
      {running ? 'Pause' : value >= 100 ? 'Restart' : value > 0 ? 'Resume' : 'Start'}
    </button>
  </div>
  <p class="muted" role="status">
    {value >= 100 ? 'Upload complete' : running ? 'Uploading…' : value > 0 ? 'Paused' : 'Ready to upload'}
  </p>
</div>
