import { NavigationMenu } from '@base-ui/react/navigation-menu'
import { disabledDuringHoverDelayTests } from '../neutral/disabledDuringHoverDelay'

disabledDuringHoverDelayTests(
  'NavigationMenu',
  NavigationMenu,
  { delay: undefined },
  (trigger, delay) => (
    <NavigationMenu.Root delay={delay}>
      <NavigationMenu.List>
        <NavigationMenu.Item value="one">
          <NavigationMenu.Trigger {...trigger}>Trigger</NavigationMenu.Trigger>
          <NavigationMenu.Content>Content</NavigationMenu.Content>
        </NavigationMenu.Item>
      </NavigationMenu.List>
      <NavigationMenu.Portal>
        <NavigationMenu.Positioner>
          <NavigationMenu.Popup data-testid="popup">
            <NavigationMenu.Viewport />
          </NavigationMenu.Popup>
        </NavigationMenu.Positioner>
      </NavigationMenu.Portal>
    </NavigationMenu.Root>
  ),
)
