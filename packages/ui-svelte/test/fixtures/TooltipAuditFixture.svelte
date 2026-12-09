<script lang="ts">
  import { Tooltip } from '../../src/tooltip'

  let {
    provider,
    root = {},
    trigger = {},
    portal = {},
    positioner = {},
    popup = {},
    arrow = {},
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
  let viewportRef = $state<HTMLElement | null>(null)
  $effect(() => {
    onRefs?.({
      trigger: triggerRef,
      portal: portalRef,
      positioner: positionerRef,
      popup: popupRef,
      arrow: arrowRef,
      viewport: viewportRef,
    })
  })
</script>

{#snippet anchor(props: any, state: any)}
  <a {...props} data-custom data-open-state={state.open ? 'open' : 'closed'}>Custom</a>
{/snippet}

{#snippet body()}
  <Tooltip.Root {...root} {handle}>
    {#snippet children({ payload })}
      {#if renderTrigger}
        <Tooltip.Trigger data-testid="trigger" render={anchor} bind:ref={triggerRef} {...trigger} />
      {:else}
        <Tooltip.Trigger data-testid="trigger" bind:ref={triggerRef} {...trigger}>Trigger</Tooltip.Trigger>
      {/if}
      <Tooltip.Portal bind:ref={portalRef} data-testid="portal" {...portal}>
        <Tooltip.Positioner bind:ref={positionerRef} data-testid="positioner" {...positioner}>
          <Tooltip.Popup bind:ref={popupRef} data-testid="popup" {...popup}>
            <Tooltip.Arrow bind:ref={arrowRef} data-testid="arrow" {...arrow} />
            <span data-testid="payload">{payload ?? ''}</span>
            {#if viewport}
              <Tooltip.Viewport bind:ref={viewportRef} data-testid="viewport" {...viewport}>
                Viewport content
              </Tooltip.Viewport>
            {:else}
              Content
            {/if}
          </Tooltip.Popup>
        </Tooltip.Positioner>
      </Tooltip.Portal>
    {/snippet}
  </Tooltip.Root>
{/snippet}

{#if provider}
  <Tooltip.Provider {...provider}>{@render body()}</Tooltip.Provider>
{:else}
  {@render body()}
{/if}
<button data-testid="outside">Outside</button>
