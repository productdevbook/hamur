<script lang="ts">
  import { Toast, useToastManager } from '../../src/toast'

  let {
    onReady,
    onRefs,
    root = {},
    content = {},
    title = {},
    description = {},
    action = {},
    close = {},
    positioner = {},
    arrow = {},
    anchored = false,
    withArrow = false,
    renderRoot = false,
    noContent = false,
  }: Record<string, any> = $props()

  const manager = useToastManager()
  // svelte-ignore state_referenced_locally
  onReady?.(manager)

  let rootRef = $state<HTMLDivElement | null>(null)
  let contentRef = $state<HTMLDivElement | null>(null)
  let titleRef = $state<HTMLHeadingElement | null>(null)
  let descriptionRef = $state<HTMLParagraphElement | null>(null)
  let actionRef = $state<HTMLButtonElement | null>(null)
  let closeRef = $state<HTMLButtonElement | null>(null)
  let positionerRef = $state<HTMLDivElement | null>(null)
  let arrowRef = $state<HTMLDivElement | null>(null)
  $effect(() => {
    onRefs?.({
      root: rootRef,
      content: contentRef,
      title: titleRef,
      description: descriptionRef,
      action: actionRef,
      close: closeRef,
      positioner: positionerRef,
      arrow: arrowRef,
    })
  })
</script>

{#snippet custom(props: any, state: any)}
  <section {...props} data-custom data-state-type={String(state.type)}>
    {@render props.children?.()}
  </section>
{/snippet}

{#snippet body(toast: any)}
  {#if renderRoot}
    <Toast.Root {toast} render={custom} bind:ref={rootRef} data-testid={`toast-${toast.id}`} {...root}>
      {@render parts(toast)}
    </Toast.Root>
  {:else}
    <Toast.Root {toast} bind:ref={rootRef} data-testid={`toast-${toast.id}`} {...root}>
      {@render parts(toast)}
    </Toast.Root>
  {/if}
{/snippet}

{#snippet parts(toast: any)}
  {#if !noContent}
    <Toast.Content bind:ref={contentRef} data-testid={`content-${toast.id}`} {...content}>
      <Toast.Title bind:ref={titleRef} data-testid={`title-${toast.id}`} {...title} />
      <Toast.Description
        bind:ref={descriptionRef}
        data-testid={`description-${toast.id}`}
        {...description}
      />
      <Toast.Action bind:ref={actionRef} data-testid={`action-${toast.id}`} {...action} />
      <Toast.Close
        bind:ref={closeRef}
        data-testid={`close-${toast.id}`}
        aria-label="close"
        {...close}
      />
    </Toast.Content>
  {/if}
  {#if withArrow}
    <Toast.Arrow bind:ref={arrowRef} data-testid={`arrow-${toast.id}`} {...arrow} />
  {/if}
{/snippet}

{#each manager.toasts as toast (toast.id)}
  {#if anchored}
    <Toast.Positioner
      {toast}
      bind:ref={positionerRef}
      data-testid={`positioner-${toast.id}`}
      {...positioner}
    >
      {@render body(toast)}
    </Toast.Positioner>
  {:else}
    {@render body(toast)}
  {/if}
{/each}
