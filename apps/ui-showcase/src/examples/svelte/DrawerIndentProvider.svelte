<script lang="ts">
  import { Drawer } from '@hamur/ui-svelte/drawer'

  let portalContainer = $state<HTMLDivElement | null>(null)
</script>

<Drawer.Provider>
  <div class="indent-root" bind:this={portalContainer}>
    <Drawer.IndentBackground class="indent-background" />
    <Drawer.Indent class="indent">
      <div class="indent-center">
        <Drawer.Root modal={false}>
          <Drawer.Trigger class="button">Open drawer</Drawer.Trigger>
          <Drawer.Portal container={portalContainer}>
            <Drawer.Backdrop class="backdrop drawer-backdrop contained" />
            <Drawer.Viewport class="sheet-viewport contained">
              <Drawer.Popup class="sheet">
                <div class="sheet-handle"></div>
                <Drawer.Content class="sheet-content">
                  <Drawer.Title class="sheet-title">Notifications</Drawer.Title>
                  <Drawer.Description class="sheet-description">
                    You are all caught up. Good job!
                  </Drawer.Description>
                  <div class="sheet-actions">
                    <Drawer.Close class="button">Close</Drawer.Close>
                  </div>
                </Drawer.Content>
              </Drawer.Popup>
            </Drawer.Viewport>
          </Drawer.Portal>
        </Drawer.Root>
      </div>
    </Drawer.Indent>
  </div>
</Drawer.Provider>
