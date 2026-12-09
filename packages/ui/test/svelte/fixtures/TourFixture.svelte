<script lang="ts">
  import {
    Tour,
    TourArrow,
    TourBackdrop,
    TourClose,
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
  } from '../../../svelte/tour'

  let { targeted = false }: { targeted?: boolean } = $props()

  const steps = $derived([
    {
      id: 'welcome',
      data: { title: 'Welcome', body: 'A short tour.' },
      ...(targeted ? { target: '#anchor', side: 'bottom' as const } : {}),
    },
    { id: 'done', data: { title: 'Done', body: 'That is all.' } },
  ])
</script>

<button id="anchor" type="button">Anchor</button>
<Tour {steps}>
  {#snippet children({ step })}
    {@const data = step?.data as { title: string; body: string } | undefined}
    <TourTrigger>Start</TourTrigger>
    <TourPortal>
      <TourBackdrop />
      <TourSpotlight />
      <TourPositioner>
        <TourPopup>
          <TourArrow />
          <TourTitle>{data?.title}</TourTitle>
          <TourDescription>{data?.body}</TourDescription>
          <TourProgress />
          <TourPrevious />
          <TourNext />
          <TourSkip />
          <TourClose />
        </TourPopup>
      </TourPositioner>
    </TourPortal>
  {/snippet}
</Tour>
