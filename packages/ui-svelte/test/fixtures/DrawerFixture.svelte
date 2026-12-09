<script lang="ts">
  import { Drawer } from '../../src/drawer'

  let { rootProps = {}, swipeArea = false, onWrapKeyDown }: Record<string, any> = $props()

  let wrap: HTMLElement | undefined = $state()
</script>

<div bind:this={wrap} role="presentation" data-testid="wrap" onkeydown={onWrapKeyDown}></div>
<Drawer.Provider>
  <Drawer.IndentBackground data-testid="indent-background" />
  <Drawer.Indent data-testid="indent">
    <Drawer.Root {...rootProps}>
      <Drawer.Trigger data-testid="trigger">Open</Drawer.Trigger>
      {#if swipeArea}
        <Drawer.SwipeArea data-testid="swipe-area" />
      {/if}
      <Drawer.Portal container={wrap}>
        <Drawer.Backdrop data-testid="backdrop" />
        <Drawer.Viewport data-testid="viewport">
          <Drawer.Popup data-testid="popup">
            <Drawer.Title>Title</Drawer.Title>
            <Drawer.Description>Description</Drawer.Description>
            <Drawer.Content>
              <span data-testid="text">Selectable</span>
              <input data-testid="field" aria-label="Field" />
            </Drawer.Content>
            <Drawer.Close data-testid="close">Close</Drawer.Close>
          </Drawer.Popup>
        </Drawer.Viewport>
      </Drawer.Portal>
    </Drawer.Root>
  </Drawer.Indent>
</Drawer.Provider>
