<script lang="ts">
  import { AlertDialog } from '../../src/alert-dialog'
  import { Dialog } from '../../src/dialog'

  let {
    alert = false,
    root = {},
    trigger = {},
    portal = {},
    popup = {},
    backdrop = {},
    viewport,
    title = {},
    description = {},
    close = {},
    renderTrigger = false,
    onRefs,
    handle,
  }: Record<string, any> = $props()

  // svelte-ignore state_referenced_locally
  const D: any = alert ? AlertDialog : Dialog

  let triggerRef = $state<HTMLElement | null>(null)
  let portalRef = $state<HTMLElement | null>(null)
  let popupRef = $state<HTMLElement | null>(null)
  let backdropRef = $state<HTMLElement | null>(null)
  let viewportRef = $state<HTMLElement | null>(null)
  let titleRef = $state<HTMLElement | null>(null)
  let descriptionRef = $state<HTMLElement | null>(null)
  let closeRef = $state<HTMLElement | null>(null)
  $effect(() => {
    onRefs?.({
      trigger: triggerRef,
      portal: portalRef,
      popup: popupRef,
      backdrop: backdropRef,
      viewport: viewportRef,
      title: titleRef,
      description: descriptionRef,
      close: closeRef,
    })
  })
</script>

{#snippet custom(props: any, state: any)}
  <a {...props} data-custom data-open-state={state.open ? 'open' : 'closed'}>Custom</a>
{/snippet}

<D.Root {...root} {handle}>
  {#snippet children({ payload }: any)}
    {#if renderTrigger}
      <D.Trigger data-testid="trigger" render={custom} bind:ref={triggerRef} {...trigger} />
    {:else}
      <D.Trigger data-testid="trigger" bind:ref={triggerRef} {...trigger}>Open</D.Trigger>
    {/if}
    <D.Portal bind:ref={portalRef} data-testid="portal" {...portal}>
      <D.Backdrop bind:ref={backdropRef} data-testid="backdrop" {...backdrop} />
      {#snippet inner()}
        <D.Popup bind:ref={popupRef} data-testid="popup" {...popup}>
          <D.Title bind:ref={titleRef} data-testid="title" {...title}>Title</D.Title>
          <D.Description bind:ref={descriptionRef} data-testid="description" {...description}>
            Description
          </D.Description>
          <span data-testid="payload">{payload ?? ''}</span>
          <input data-testid="input" />
          <D.Close bind:ref={closeRef} data-testid="close" {...close}>Close</D.Close>
        </D.Popup>
      {/snippet}
      {#if viewport}
        <D.Viewport bind:ref={viewportRef} data-testid="viewport" {...viewport}>
          {@render inner()}
        </D.Viewport>
      {:else}
        {@render inner()}
      {/if}
    </D.Portal>
  {/snippet}
</D.Root>
<button data-testid="outside">Outside</button>
