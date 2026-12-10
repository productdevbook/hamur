<script lang="ts">
  import type { TourStep } from '@hamur/ui-svelte/tour'
  import { Button } from '#lib/components/ui/button/index.js'
  import { Input } from '#lib/components/ui/input/index.js'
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
    TourSkip,
    TourSpotlight,
    TourTitle,
    TourTrigger,
  } from '#lib/components/ui/tour/index.js'

  interface Copy {
    title: string
    body: string
  }

  let page = $state<HTMLDivElement | null>(null)
  const target = (name: string) => () => page?.querySelector(`[data-target="${name}"]`) ?? null
  const steps: TourStep<Copy>[] = [
    { id: 'welcome', data: { title: 'Welcome', body: 'Two stops show you around.' } },
    {
      id: 'upload',
      target: target('upload'),
      data: { title: 'Upload', body: 'Add files from your computer.' },
    },
    {
      id: 'search',
      target: target('search'),
      data: { title: 'Search', body: 'Find a file by its name.' },
    },
  ]
  const copy = (step: TourStep | null) => step?.data as Copy | undefined
</script>

<div bind:this={page} class="flex w-sm max-w-full flex-col gap-4">
  <div class="flex gap-2">
    <Button data-target="upload" variant="outline">Upload</Button>
    <Input data-target="search" aria-label="Search files" placeholder="Search files" />
  </div>
  <Tour {steps}>
    {#snippet children({ step })}
      <TourTrigger>
        {#snippet render(props)}
          <Button {...props} class="self-start" />
        {/snippet}
        Start the tour
      </TourTrigger>
      <TourPortal>
        <TourBackdrop />
        <TourSpotlight />
        <TourPositioner>
          <TourPopup>
            <TourArrow />
            <TourProgress />
            <TourTitle>{copy(step)?.title}</TourTitle>
            <TourDescription>{copy(step)?.body}</TourDescription>
            <div class="flex gap-2">
              <TourSkip class="mr-auto" />
              <TourPrevious />
              <TourNext />
            </div>
          </TourPopup>
        </TourPositioner>
      </TourPortal>
    {/snippet}
  </Tour>
</div>
