<script lang="ts">
  import { onDestroy } from 'svelte'
  import { Tour, type TourStep } from '@hamur/ui-svelte/tour'

  interface Copy {
    title: string
    body: string
  }

  const BARS = [40, 65, 50, 80, 95, 70]
  let report = $state<'none' | 'loading' | 'loaded'>('none')
  let timeout: ReturnType<typeof setTimeout> | undefined
  let load = $state<HTMLButtonElement | null>(null)
  let chart = $state<HTMLDivElement | null>(null)
  const steps: TourStep<Copy>[] = [
    {
      id: 'load',
      target: () => load,
      data: { title: 'Load a report', body: 'Next loads the report; the tour waits for its chart.' },
    },
    {
      id: 'chart',
      target: () => chart,
      data: { title: 'Revenue by month', body: 'Each bar is one month of the last half year.' },
    },
  ]
  const copy = (step: TourStep | null) => step?.data as Copy | undefined
  const startLoading = () => {
    if (report !== 'none') return
    report = 'loading'
    timeout = setTimeout(() => (report = 'loaded'), 1500)
  }
  onDestroy(() => clearTimeout(timeout))
</script>

<div class="tour-page">
  <div class="tour-toolbar">
    <button bind:this={load} type="button" class="button" onclick={startLoading}>Load report</button>
  </div>
  {#if report === 'loaded'}
    <div bind:this={chart} class="tour-chart" role="img" aria-label="Revenue by month">
      {#each BARS as height, index (index)}
        <span class="tour-bar" style:height="{height}%"></span>
      {/each}
    </div>
  {:else}
    <p class="muted">{report === 'loading' ? 'Loading the chart…' : 'No report loaded.'}</p>
  {/if}
  <Tour.Root
    {steps}
    onOpenChange={(open) => {
      if (!open) return
      clearTimeout(timeout)
      report = 'none'
    }}
    onStepChange={(id) => {
      if (id === 'chart') startLoading()
    }}
  >
    {#snippet children({ step })}
      <Tour.Trigger class="button">Show me around</Tour.Trigger>
      <Tour.Portal>
        <Tour.Backdrop class="backdrop" />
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
            <Tour.Title class="popover-title">{copy(step)?.title}</Tour.Title>
            <Tour.Description class="muted">{copy(step)?.body}</Tour.Description>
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
