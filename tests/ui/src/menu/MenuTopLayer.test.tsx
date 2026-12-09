import { Menu } from '@base-ui/react/menu'
import { createRenderer } from '#test-utils'
import { topLayerConformanceTests } from '../top-layer/topLayerConformanceTests'

topLayerConformanceTests({
  render: createRenderer().render,
  parts: Menu,
  name: 'Menu',
  positioned: true,
  close: (testId, parts) => <parts.Item data-testid={testId}>Close</parts.Item>,
  closeReason: 'item-press',
  nested: { ...Menu, Root: Menu.SubmenuRoot, Trigger: Menu.SubmenuTrigger },
  innerPositionerProps: { side: 'top', sideOffset: -30 },
  // A submenu opens on hover; one still under the pointer after Escape opens once entered again.
  openNested: async (user, trigger) => {
    await user.unhover(trigger)
    await user.hover(trigger)
  },
  initialFocus: false,
})
