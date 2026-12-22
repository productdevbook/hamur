<script lang="ts">
  import { LoadingOverlay } from '@hamur/ui-svelte/loading-overlay'
  import { Progress } from '@hamur/ui-svelte/progress'
  import { play } from './_play'

  let loading = $state(false)
  let done = $state(0)
  let note = $state('')

  $effect(() => {
    if (!loading) return
    let next = 0
    const timer = setInterval(() => {
      next += 10
      done = next
      if (next >= 100) finish('Imported 120 contacts.')
    }, 300)
    return () => clearInterval(timer)
  })

  const start = () => {
    done = 0
    note = ''
    loading = true
  }

  const finish = (text: string) => {
    loading = false
    note = text
  }
</script>

<div class="loading-overlay-demo">
  <LoadingOverlay.Root
    class="loading-overlay"
    {loading}
    labels={{ loading: 'Importing contacts' }}
    {...play('Root')}
  >
    <LoadingOverlay.Content class="loading-overlay-content" {...play('Content')}>
      <div class="loading-overlay-form">
        <p class="loading-overlay-note">contacts.csv holds 120 contacts.</p>
        <button
          type="button"
          class="button"
          onclick={start}
        >
          Import contacts
        </button>
      </div>
    </LoadingOverlay.Content>
    <LoadingOverlay.Overlay class="loading-overlay-veil" {...play('Overlay')}>
      <Progress.Root class="loading-overlay-progress" value={done}>
        <Progress.Label>Importing</Progress.Label>
        <Progress.Track class="loading-overlay-track">
          <Progress.Indicator class="loading-overlay-fill" />
        </Progress.Track>
      </Progress.Root>
      <button
        type="button"
        class="button"
        onclick={() => finish('Import cancelled.')}
      >
        Cancel
      </button>
    </LoadingOverlay.Overlay>
  </LoadingOverlay.Root>
  <p class="loading-overlay-note">{note}</p>
</div>
