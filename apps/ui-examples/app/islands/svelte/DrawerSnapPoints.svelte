<script lang="ts">
  import { Drawer } from '@hamur/ui-svelte/drawer'

  const TOP_MARGIN_REM = 1
  const VISIBLE_SNAP_POINTS_REM = [30]

  function toViewportSnapPoint(heightRem: number) {
    return `${heightRem + TOP_MARGIN_REM}rem`
  }

  const snapPoints = [...VISIBLE_SNAP_POINTS_REM.map(toViewportSnapPoint), 1]
</script>

<Drawer.Root {snapPoints}>
  <Drawer.Trigger class="button">Open snap drawer</Drawer.Trigger>
  <Drawer.Portal>
    <Drawer.Backdrop class="backdrop drawer-backdrop" />
    <Drawer.Viewport class="snap-viewport">
      <Drawer.Popup class="snap-sheet" style="--top-margin: {TOP_MARGIN_REM}rem">
        <div class="snap-drag">
          <div class="sheet-handle"></div>
          <Drawer.Title class="sheet-title">Snap points</Drawer.Title>
        </div>
        <Drawer.Content class="snap-scroll">
          <div class="sheet-content">
            <Drawer.Description class="sheet-description">
              Drag the sheet to snap between a compact peek and a near full-height view.
            </Drawer.Description>
            <div class="snap-cards" aria-hidden="true">
              {#each { length: 20 }, index (index)}
                <div class="snap-card"></div>
              {/each}
            </div>
            <div class="sheet-actions end">
              <Drawer.Close class="button">Close</Drawer.Close>
            </div>
          </div>
        </Drawer.Content>
      </Drawer.Popup>
    </Drawer.Viewport>
  </Drawer.Portal>
</Drawer.Root>
