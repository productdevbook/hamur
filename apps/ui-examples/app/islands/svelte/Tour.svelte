<script lang="ts">
  import { Tour, type TourStep } from '@hamur/ui-svelte/tour'
  import { play } from './_play'

  interface Copy {
    title: string
    body: string
  }

  let newFile = $state<HTMLButtonElement | null>(null)
  let search = $state<HTMLInputElement | null>(null)
  let settings = $state<HTMLElement | null>(null)
  const steps: TourStep<Copy>[] = [
    {
      id: 'new-file',
      target: () => newFile,
      data: { title: 'Create a file', body: 'Start a blank document from the toolbar.' },
    },
    {
      id: 'search',
      target: () => search,
      data: { title: 'Find anything', body: 'Search file names and their contents.' },
    },
    {
      id: 'settings',
      target: () => settings,
      side: 'top',
      data: { title: 'Your settings', body: 'Turn autosave and sharing on or off here.' },
    },
  ]
  const copy = (step: TourStep | null) => step?.data as Copy | undefined
</script>

<div class="tour-page">
  <div class="tour-toolbar">
    <button bind:this={newFile} type="button" class="button">New file</button>
    <input
      bind:this={search}
      class="input tour-search"
      aria-label="Search files"
      placeholder="Search files"
    />
  </div>
  <section bind:this={settings} class="tour-settings" aria-label="Settings">
    <label class="row"><input type="checkbox" checked />Autosave</label>
    <label class="row"><input type="checkbox" />Share with my team</label>
  </section>
  <Tour.Root {steps} {...play('Root')}>
    {#snippet children({ step })}
      <Tour.Trigger class="button" {...play('Trigger')}>Take the tour</Tour.Trigger>
      <Tour.Portal {...play('Portal')}>
        <Tour.Backdrop class="backdrop" {...play('Backdrop')} />
        <Tour.Spotlight class="tour-spotlight" {...play('Spotlight')} />
        <Tour.Positioner class="tour-positioner" {...play('Positioner')}>
          <Tour.Popup class="popover tour-popup" {...play('Popup')}>
            <Tour.Arrow class="arrow" {...play('Arrow')} />
            <div class="tour-head">
              <Tour.Progress class="tour-progress" {...play('Progress')} />
              <Tour.Close class="tour-close" aria-label="Close tour" {...play('Close')}>
                <svg class="tour-icon" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              </Tour.Close>
            </div>
            <Tour.Title class="popover-title" {...play('Title')}>{copy(step)?.title}</Tour.Title>
            <Tour.Description class="muted" {...play('Description')}>{copy(step)?.body}</Tour.Description>
            <div class="tour-footer">
              <Tour.Skip class="tour-skip" {...play('Skip')} />
              <Tour.Previous class="button" {...play('Previous')} />
              <Tour.Next class="button" {...play('Next')} />
            </div>
          </Tour.Popup>
        </Tour.Positioner>
      </Tour.Portal>
    {/snippet}
  </Tour.Root>
</div>
