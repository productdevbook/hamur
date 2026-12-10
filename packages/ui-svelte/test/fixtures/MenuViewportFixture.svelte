<script lang="ts">
  import { Menu } from '../../src/menu'

  const handle = Menu.createHandle<string>()
</script>

<div>
  <Menu.Trigger {handle} id="one" payload="first" data-testid="one">One</Menu.Trigger>
  <Menu.Trigger {handle} id="two" payload="second" data-testid="two">Two</Menu.Trigger>
  <Menu.Root {handle}>
    {#snippet children({ payload })}
      <Menu.Portal>
        <Menu.Positioner>
          <Menu.Popup data-testid="popup">
            <Menu.Viewport data-testid="viewport">
              <Menu.Item data-testid={`Item ${payload}`}>{`Item ${payload}`}</Menu.Item>
            </Menu.Viewport>
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    {/snippet}
  </Menu.Root>
</div>
