<script lang="ts">
  import { Drawer } from '@hamur/ui-svelte/drawer'
  import { play } from '../play'
</script>

<Drawer.Root swipeDirection="right" {...play('Root')}>
  <Drawer.Trigger class="button" {...play('Trigger')}>Open drawer</Drawer.Trigger>
  <Drawer.Portal {...play('Portal')}>
    <Drawer.Backdrop class="backdrop drawer-backdrop" {...play('Backdrop')} />
    <Drawer.Viewport class="drawer-viewport" {...play('Viewport')}>
      <Drawer.Popup class="drawer" {...play('Popup')}>
        <Drawer.Content {...play('Content')}>
          <Drawer.Title class="dialog-title" {...play('Title')}>Filters</Drawer.Title>
          <Drawer.Description class="muted" {...play('Description')}>
            Narrow the list down. Swipe right or press Esc to close.
          </Drawer.Description>
          <div class="actions">
            <Drawer.Close class="button" {...play('Close')}>Done</Drawer.Close>
          </div>
        </Drawer.Content>
      </Drawer.Popup>
    </Drawer.Viewport>
  </Drawer.Portal>
</Drawer.Root>
