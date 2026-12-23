<script lang="ts">
  import { LoadingOverlay } from '@hamur/ui-svelte/loading-overlay'
  import { play } from './_play'

  let loading = $state(false)
  let note = $state('')

  $effect(() => {
    if (!loading) return
    const timer = setTimeout(() => (loading = false), 2000)
    return () => clearTimeout(timer)
  })

  const save = (event: SubmitEvent) => {
    event.preventDefault()
    note = ''
    loading = true
  }
</script>

<div class="loading-overlay-demo">
  <LoadingOverlay.Root
    class="loading-overlay"
    {loading}
    {...play('Root', {
      onBlockedChange: (blocked: boolean) => {
        if (!blocked) note = 'Address saved.'
      },
    })}
  >
    <LoadingOverlay.Content class="loading-overlay-content" {...play('Content')}>
      <form class="loading-overlay-form" aria-label="Delivery address" onsubmit={save}>
        <label class="loading-overlay-field">
          Name
          <input class="input" name="name" value="Ada Lovelace" />
        </label>
        <label class="loading-overlay-field">
          City
          <input class="input" name="city" value="London" />
        </label>
        <button type="submit" class="button">
          Save
        </button>
      </form>
    </LoadingOverlay.Content>
    <LoadingOverlay.Overlay class="loading-overlay-veil" {...play('Overlay')}>
      <span class="loading-overlay-spinner" aria-hidden="true" />
      Saving
    </LoadingOverlay.Overlay>
  </LoadingOverlay.Root>
  <p class="loading-overlay-note">{note}</p>
</div>
