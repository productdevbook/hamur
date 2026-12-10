<script lang="ts">
  import { Menu } from '../../src/menu'

  let { count = 200 }: { count?: number } = $props()
  const items = $derived(Array.from({ length: count }, (_, index) => index))
</script>

<Menu.Root>
  <Menu.Trigger data-testid="trigger">Open</Menu.Trigger>
  <Menu.Portal>
    <Menu.Positioner>
      <Menu.Popup data-testid="popup">
        {#each items as index (index)}
          <Menu.Item>Item {index}</Menu.Item>
        {/each}
      </Menu.Popup>
    </Menu.Positioner>
  </Menu.Portal>
</Menu.Root>
