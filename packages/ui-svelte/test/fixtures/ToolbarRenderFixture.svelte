<script lang="ts">
  import { Menu } from '../../src/menu'
  import { Toolbar } from '../../src/toolbar'

  let { disabled = false }: { disabled?: boolean } = $props()
</script>

<Toolbar.Root data-testid="root">
  <Menu.Root>
    <!-- A part rendered through another Base UI component: the toolbar's ref reaches its element. -->
    <Toolbar.Button data-testid="menu" {disabled}>
      {#snippet render(props)}
        <Menu.Trigger {...props}>Menu</Menu.Trigger>
      {/snippet}
    </Toolbar.Button>
    <Menu.Portal>
      <Menu.Positioner>
        <Menu.Popup>
          <Menu.Item data-testid="item-1">1</Menu.Item>
          <Menu.Item data-testid="item-2">2</Menu.Item>
        </Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  </Menu.Root>
  <Toolbar.Link data-testid="after" href="#">After</Toolbar.Link>
</Toolbar.Root>
