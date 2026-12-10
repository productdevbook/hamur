<script lang="ts">
  import { Drawer } from '../../src/drawer'

  let {
    root = {},
    trigger = {},
    portal = {},
    popup = {},
    backdrop = {},
    viewport,
    content = {},
    title = {},
    description = {},
    close = {},
    swipeArea,
    provider = false,
    keyboard = false,
    renderTrigger = false,
    onRefs,
    handle,
  }: Record<string, any> = $props()

  let triggerRef = $state<HTMLElement | null>(null)
  let portalRef = $state<HTMLElement | null>(null)
  let popupRef = $state<HTMLElement | null>(null)
  let backdropRef = $state<HTMLElement | null>(null)
  let viewportRef = $state<HTMLElement | null>(null)
  let contentRef = $state<HTMLElement | null>(null)
  let titleRef = $state<HTMLElement | null>(null)
  let descriptionRef = $state<HTMLElement | null>(null)
  let closeRef = $state<HTMLElement | null>(null)
  let swipeAreaRef = $state<HTMLElement | null>(null)
  let indentRef = $state<HTMLElement | null>(null)
  let indentBackgroundRef = $state<HTMLElement | null>(null)
  $effect(() => {
    onRefs?.({
      trigger: triggerRef,
      portal: portalRef,
      popup: popupRef,
      backdrop: backdropRef,
      viewport: viewportRef,
      content: contentRef,
      title: titleRef,
      description: descriptionRef,
      close: closeRef,
      'swipe-area': swipeAreaRef,
      indent: indentRef,
      'indent-background': indentBackgroundRef,
    })
  })
</script>

{#snippet custom(props: any, state: any)}
  <a {...props} data-custom data-open-state={state.open ? 'open' : 'closed'}>Custom</a>
{/snippet}

{#snippet body()}
  <Drawer.Root {...root} {handle}>
    {#snippet children({ payload }: any)}
      {#if renderTrigger}
        <Drawer.Trigger data-testid="trigger" render={custom} bind:ref={triggerRef} {...trigger} />
      {:else}
        <Drawer.Trigger data-testid="trigger" bind:ref={triggerRef} {...trigger}
          >Open</Drawer.Trigger
        >
      {/if}
      {#if swipeArea}
        <Drawer.SwipeArea data-testid="swipe-area" bind:ref={swipeAreaRef} {...swipeArea} />
      {/if}
      <Drawer.Portal bind:ref={portalRef} data-testid="portal" {...portal}>
        <Drawer.Backdrop bind:ref={backdropRef} data-testid="backdrop" {...backdrop} />
        {#snippet inner()}
          <Drawer.Popup bind:ref={popupRef} data-testid="popup" {...popup}>
            <Drawer.Title bind:ref={titleRef} data-testid="title" {...title}>Title</Drawer.Title>
            <Drawer.Description
              bind:ref={descriptionRef}
              data-testid="description"
              {...description}
            >
              Description
            </Drawer.Description>
            <Drawer.Content bind:ref={contentRef} data-testid="content" {...content}>
              {#snippet fields()}
                <span data-testid="payload">{payload ?? ''}</span>
                <input data-testid="input" />
              {/snippet}
              {#if keyboard}
                <Drawer.VirtualKeyboardProvider>{@render fields()}</Drawer.VirtualKeyboardProvider>
              {:else}
                {@render fields()}
              {/if}
            </Drawer.Content>
            <Drawer.Close bind:ref={closeRef} data-testid="close" {...close}>Close</Drawer.Close>
          </Drawer.Popup>
        {/snippet}
        {#if viewport}
          <Drawer.Viewport bind:ref={viewportRef} data-testid="viewport" {...viewport}>
            {@render inner()}
          </Drawer.Viewport>
        {:else}
          {@render inner()}
        {/if}
      </Drawer.Portal>
    {/snippet}
  </Drawer.Root>
{/snippet}

{#if provider}
  <Drawer.Provider>
    <Drawer.IndentBackground bind:ref={indentBackgroundRef} data-testid="indent-background" />
    <Drawer.Indent bind:ref={indentRef} data-testid="indent">
      {@render body()}
    </Drawer.Indent>
  </Drawer.Provider>
{:else}
  {@render body()}
{/if}
<button data-testid="outside">Outside</button>
