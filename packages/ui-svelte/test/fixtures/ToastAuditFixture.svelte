<script lang="ts">
  import { Toast } from '../../src/toast'
  import ToastAuditList from './ToastAuditList.svelte'

  let {
    provider = {},
    viewport = {},
    portal = false,
    container,
    renderViewport = false,
    onRefs,
    ...list
  }: Record<string, any> = $props()

  let viewportRef = $state<HTMLDivElement | null>(null)
  let portalRef = $state<HTMLDivElement | null>(null)
  $effect(() => {
    onRefs?.({ viewport: viewportRef, portal: portalRef })
  })
</script>

{#snippet customViewport(props: any, state: any)}
  <aside {...props} data-custom data-state-expanded={String(state.expanded)}>
    {@render props.children?.()}
  </aside>
{/snippet}

{#snippet entries()}
  {#if renderViewport}
    <Toast.Viewport bind:ref={viewportRef} render={customViewport} data-testid="viewport" {...viewport}>
      <ToastAuditList {...list} {onRefs} />
    </Toast.Viewport>
  {:else}
    <Toast.Viewport bind:ref={viewportRef} data-testid="viewport" {...viewport}>
      <ToastAuditList {...list} {onRefs} />
    </Toast.Viewport>
  {/if}
{/snippet}

<button data-testid="before">Before</button>
<Toast.Provider {...provider}>
  {#if portal}
    <Toast.Portal bind:ref={portalRef} data-testid="portal" {container}>
      {@render entries()}
    </Toast.Portal>
  {:else}
    {@render entries()}
  {/if}
</Toast.Provider>
<button data-testid="outside">Outside</button>
