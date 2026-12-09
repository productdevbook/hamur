<script lang="ts">
  import { NavigationMenu } from '../../../src/navigation-menu'
</script>

<NavigationMenu.Root defaultValue="overview">
  <NavigationMenu.List>
    <NavigationMenu.Item value="overview">
      <NavigationMenu.Trigger>
        Overview
        <NavigationMenu.Icon />
      </NavigationMenu.Trigger>
      <NavigationMenu.Content>
        <NavigationMenu.Link href="#quick-start">Quick Start</NavigationMenu.Link>
      </NavigationMenu.Content>
    </NavigationMenu.Item>
    <NavigationMenu.Item>
      <NavigationMenu.Link href="#github">GitHub</NavigationMenu.Link>
    </NavigationMenu.Item>
  </NavigationMenu.List>
  <NavigationMenu.Portal>
    <NavigationMenu.Positioner sideOffset={10}>
      <NavigationMenu.Popup>
        <NavigationMenu.Arrow />
        <NavigationMenu.Viewport />
      </NavigationMenu.Popup>
    </NavigationMenu.Positioner>
  </NavigationMenu.Portal>
</NavigationMenu.Root>
