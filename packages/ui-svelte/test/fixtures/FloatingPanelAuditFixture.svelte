<script lang="ts">
  import { FloatingPanel } from '../../src/floating-panel'

  let {
    root = {},
    trigger = {},
    popup = {},
    dragHandle = {},
    maximize = {},
    minimize = {},
    body = {},
    resizeHandle = {},
    maximizeText = false,
    renderPopup = false,
    attach,
    record,
    handle,
  }: Record<string, any> = $props()

  let triggerRef = $state<HTMLElement | null>(null)
  let popupRef = $state<HTMLElement | null>(null)
  let dragRef = $state<HTMLElement | null>(null)
  let bodyRef = $state<HTMLElement | null>(null)
  let maximizeRef = $state<HTMLElement | null>(null)
  let resizeRef = $state<HTMLElement | null>(null)
  $effect(() => {
    record?.({
      trigger: triggerRef,
      popup: popupRef,
      dragHandle: dragRef,
      body: bodyRef,
      maximize: maximizeRef,
      resizeHandle: resizeRef,
    })
  })
</script>

{#snippet custom(props: Record<string, any>, state: Record<string, any>)}
  <section
    {...props}
    data-rendered-stage={state.stage}
    data-rendered-dragging={String(state.dragging)}
    data-rendered-open={String(state.open)}
  >
    {@render props.children?.()}
  </section>
{/snippet}

<button type="button" data-testid="before">Before</button>
<FloatingPanel.Root defaultPosition={{ x: 40, y: 80 }} defaultSize={{ width: 240, height: 180 }} {handle} {...root}>
  <FloatingPanel.Trigger data-testid="trigger" bind:ref={triggerRef} {...trigger}>
    Open inspector
  </FloatingPanel.Trigger>
  <FloatingPanel.Portal data-testid="portal">
    {#if renderPopup}
      <FloatingPanel.Popup data-testid="popup" render={custom} bind:ref={popupRef} {...popup}>
        <FloatingPanel.Title data-testid="title">Inspector</FloatingPanel.Title>
      </FloatingPanel.Popup>
    {:else}
      <FloatingPanel.Popup data-testid="popup" bind:ref={popupRef} {...popup} {@attach (node: HTMLElement) => attach?.(node)}>
        <FloatingPanel.DragHandle data-testid="drag-handle" bind:ref={dragRef} {...dragHandle}>
          <FloatingPanel.Title data-testid="title">Inspector</FloatingPanel.Title>
          <FloatingPanel.Minimize data-testid="minimize" {...minimize}>
            <span aria-hidden="true">_</span>
          </FloatingPanel.Minimize>
          <FloatingPanel.Maximize data-testid="maximize" bind:ref={maximizeRef} {...maximize}>
            {#if maximizeText}Full screen{:else}<span aria-hidden="true">□</span>{/if}
          </FloatingPanel.Maximize>
          <FloatingPanel.Close data-testid="close" aria-label="Close inspector">×</FloatingPanel.Close>
        </FloatingPanel.DragHandle>
        <FloatingPanel.Body data-testid="body" bind:ref={bodyRef} {...body}>
          <FloatingPanel.Description data-testid="description">Layers</FloatingPanel.Description>
          <input data-testid="field" aria-label="Name" />
        </FloatingPanel.Body>
        <FloatingPanel.ResizeHandle data-testid="resize-right" position="right" bind:ref={resizeRef} {...resizeHandle} />
        <FloatingPanel.ResizeHandle data-testid="resize-corner" position="bottom-right" />
      </FloatingPanel.Popup>
    {/if}
  </FloatingPanel.Portal>
</FloatingPanel.Root>
<button type="button" data-testid="after">After</button>
