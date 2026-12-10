<script lang="ts">
  import { Tour, type TourRootActions, type TourStep } from '@hamur/ui-svelte/tour'

  interface Copy {
    title: string
    body: string
  }

  let open = $state(false)
  let step = $state('compose')
  const actionsRef: { current: TourRootActions | null } = { current: null }
  let compose = $state<HTMLButtonElement | null>(null)
  let labels = $state<HTMLButtonElement | null>(null)
  let archive = $state<HTMLButtonElement | null>(null)
  const steps: TourStep<Copy>[] = [
    {
      id: 'compose',
      target: () => compose,
      data: { title: 'Compose', body: 'Write a new message.' },
    },
    {
      id: 'labels',
      target: () => labels,
      data: { title: 'Labels', body: 'Sort messages under labels of your own.' },
    },
    {
      id: 'archive',
      target: () => archive,
      data: { title: 'Archive', body: 'Clear the inbox without deleting anything.' },
    },
  ]
  const copy = (shown: TourStep | null) => shown?.data as Copy | undefined
</script>

<div class="tour-page">
  <ol class="tour-steps" aria-label="Tour steps">
    {#each steps as item (item.id)}
      <li>
        <button
          type="button"
          class="tour-step"
          aria-current={item.id === step ? 'step' : undefined}
          onclick={() => {
            step = item.id
            open = true
          }}
        >
          {item.data?.title}
        </button>
      </li>
    {/each}
  </ol>
  <div class="tour-toolbar">
    <button type="button" class="button" onclick={() => actionsRef.current?.start('compose')}>
      Restart
    </button>
    <p class="muted">{open ? 'Open' : 'Closed'}. Step: {step}.</p>
  </div>
  <div class="tour-toolbar">
    <button bind:this={compose} type="button" class="button">Compose</button>
    <button bind:this={labels} type="button" class="button">Labels</button>
    <button bind:this={archive} type="button" class="button">Archive</button>
  </div>
  <Tour.Root
    {steps}
    {open}
    onOpenChange={(next) => (open = next)}
    {step}
    onStepChange={(id) => (step = id)}
    {actionsRef}
    modal={false}
  >
    {#snippet children({ step: shown })}
      <Tour.Portal>
        <Tour.Spotlight class="tour-spotlight" />
        <Tour.Positioner class="tour-positioner">
          <Tour.Popup class="popover tour-popup">
            <Tour.Arrow class="arrow" />
            <div class="tour-head">
              <Tour.Progress class="tour-progress" />
              <Tour.Close class="tour-close" aria-label="Close tour">
                <svg class="tour-icon" viewBox="0 0 16 16" aria-hidden="true">
                  <path d="M4 4l8 8M12 4l-8 8" />
                </svg>
              </Tour.Close>
            </div>
            <Tour.Title class="popover-title">{copy(shown)?.title}</Tour.Title>
            <Tour.Description class="muted">{copy(shown)?.body}</Tour.Description>
            <div class="tour-footer">
              <Tour.Previous class="button" />
              <Tour.Next class="button" />
            </div>
          </Tour.Popup>
        </Tour.Positioner>
      </Tour.Portal>
    {/snippet}
  </Tour.Root>
</div>
