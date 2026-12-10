<script lang="ts">
  import { DirectionProvider } from '../../src/direction-provider'
  import { NavigationMenu } from '../../src/navigation-menu'

  let { rootProps = {}, rtl = false }: Record<string, any> = $props()
</script>

{#snippet menu()}
  <NavigationMenu.Root data-testid="root" {...rootProps}>
    <NavigationMenu.List data-testid="list">
      <NavigationMenu.Item value="overview">
        <NavigationMenu.Trigger data-testid="trigger-overview">
          Overview
          <NavigationMenu.Icon data-testid="icon" />
        </NavigationMenu.Trigger>
        <NavigationMenu.Content data-testid="content-overview">
          <NavigationMenu.Link href="#quick-start" data-testid="link-quick-start">
            Quick Start
          </NavigationMenu.Link>
        </NavigationMenu.Content>
      </NavigationMenu.Item>
      <NavigationMenu.Item value="handbook">
        <NavigationMenu.Trigger data-testid="trigger-handbook">Handbook</NavigationMenu.Trigger>
        <NavigationMenu.Content data-testid="content-handbook">
          <NavigationMenu.Link href="#styling" data-testid="link-styling">Styling</NavigationMenu.Link>
        </NavigationMenu.Content>
      </NavigationMenu.Item>
    </NavigationMenu.List>
    <NavigationMenu.Portal>
      <NavigationMenu.Backdrop data-testid="backdrop" />
      <NavigationMenu.Positioner data-testid="positioner">
        <NavigationMenu.Popup data-testid="popup">
          <NavigationMenu.Arrow data-testid="arrow" />
          <NavigationMenu.Viewport data-testid="viewport" />
        </NavigationMenu.Popup>
      </NavigationMenu.Positioner>
    </NavigationMenu.Portal>
  </NavigationMenu.Root>
{/snippet}

{#if rtl}
  <DirectionProvider direction="rtl">
    {@render menu()}
  </DirectionProvider>
{:else}
  {@render menu()}
{/if}
