<script lang="ts">
  import { PreviewCard } from '../../src/preview-card'

  let {
    root = {},
    trigger = {},
    portal = {},
    positioner = {},
    popup = {},
    arrow = {},
    backdrop = {},
    viewport,
    renderTrigger = false,
    onRefs,
    handle,
  }: Record<string, any> = $props()

  let triggerRef = $state<HTMLElement | null>(null)
  let portalRef = $state<HTMLElement | null>(null)
  let positionerRef = $state<HTMLElement | null>(null)
  let popupRef = $state<HTMLElement | null>(null)
  let arrowRef = $state<HTMLElement | null>(null)
  let backdropRef = $state<HTMLElement | null>(null)
  let viewportRef = $state<HTMLElement | null>(null)
  $effect(() => {
    onRefs?.({
      trigger: triggerRef,
      portal: portalRef,
      positioner: positionerRef,
      popup: popupRef,
      arrow: arrowRef,
      backdrop: backdropRef,
      viewport: viewportRef,
    })
  })
</script>

{#snippet anchor(props: any, state: any)}
  <span {...props} data-custom data-open-state={state.open ? 'open' : 'closed'}>Custom</span>
{/snippet}

<PreviewCard.Root {...root} {handle}>
  {#snippet children({ payload })}
    {#if renderTrigger}
      <PreviewCard.Trigger data-testid="trigger" render={anchor} bind:ref={triggerRef} {...trigger} />
    {:else}
      <PreviewCard.Trigger data-testid="trigger" href="#home" bind:ref={triggerRef} {...trigger}>
        Trigger
      </PreviewCard.Trigger>
    {/if}
    <PreviewCard.Portal bind:ref={portalRef} data-testid="portal" {...portal}>
      <PreviewCard.Backdrop bind:ref={backdropRef} data-testid="backdrop" {...backdrop} />
      <PreviewCard.Positioner bind:ref={positionerRef} data-testid="positioner" {...positioner}>
        <PreviewCard.Popup bind:ref={popupRef} data-testid="popup" {...popup}>
          <PreviewCard.Arrow bind:ref={arrowRef} data-testid="arrow" {...arrow} />
          <span data-testid="payload">{payload ?? ''}</span>
          {#if viewport}
            <PreviewCard.Viewport bind:ref={viewportRef} data-testid="viewport" {...viewport}>
              Viewport content
            </PreviewCard.Viewport>
          {:else}
            Content
          {/if}
        </PreviewCard.Popup>
      </PreviewCard.Positioner>
    </PreviewCard.Portal>
  {/snippet}
</PreviewCard.Root>
<button data-testid="outside">Outside</button>
