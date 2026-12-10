<script lang="ts">
  import type { TourStep } from '@hamur/ui-svelte/tour'
  import { Button } from '#lib/components/ui/button/index.js'
  import {
    Tour,
    TourArrow,
    TourBackdrop,
    TourDescription,
    TourNext,
    TourPopup,
    TourPortal,
    TourPositioner,
    TourPrevious,
    TourProgress,
    TourSpotlight,
    TourTitle,
  } from '#lib/components/ui/tour/index.js'

  interface Copy {
    title: string
    body: string
  }

  let open = $state(false)
  let step = $state('compose')
  let page = $state<HTMLDivElement | null>(null)
  const target = (name: string) => () => page?.querySelector(`[data-target="${name}"]`) ?? null
  const steps: TourStep<Copy>[] = [
    {
      id: 'compose',
      target: target('compose'),
      data: { title: 'Compose', body: 'Write a new message.' },
    },
    {
      id: 'archive',
      target: target('archive'),
      data: { title: 'Archive', body: 'Clear the inbox without deleting anything.' },
    },
  ]
  const copy = (shown: TourStep | null) => shown?.data as Copy | undefined
</script>

<div bind:this={page} class="flex flex-col items-start gap-4">
  <div class="flex gap-2">
    <Button data-target="compose" variant="outline">Compose</Button>
    <Button data-target="archive" variant="outline">Archive</Button>
  </div>
  <div class="flex items-center gap-3">
    <Button onclick={() => (open = true)}>Show me</Button>
    <p class="text-sm text-muted-foreground">{open ? 'Open' : 'Closed'} at {step}</p>
  </div>
  <Tour
    {steps}
    {open}
    onOpenChange={(next) => (open = next)}
    {step}
    onStepChange={(id) => (step = id)}
  >
    {#snippet children({ step: shown })}
      <TourPortal>
        <TourBackdrop />
        <TourSpotlight />
        <TourPositioner>
          <TourPopup>
            <TourArrow />
            <TourProgress />
            <TourTitle>{copy(shown)?.title}</TourTitle>
            <TourDescription>{copy(shown)?.body}</TourDescription>
            <div class="flex justify-end gap-2">
              <TourPrevious />
              <TourNext />
            </div>
          </TourPopup>
        </TourPositioner>
      </TourPortal>
    {/snippet}
  </Tour>
</div>
