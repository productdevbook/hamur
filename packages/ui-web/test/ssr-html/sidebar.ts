import type { Primitive } from '@hamur/ui-core/primitive/index'
import {
  sidebarGroupPrimitive,
  sidebarGroupTags,
  sidebarMenuItemPrimitive,
  sidebarMenuItemTags,
  sidebarPrimitive,
  sidebarTags,
} from '@hamur/ui-dom/sidebar'
import { authoredOf, nameOf, optionNames, partOf, serverInstance, slotPropNames } from './builders'
import type { WebBuilder } from './builders'
import '../../src/sidebar/index'

const ROOT = sidebarPrimitive as unknown as Primitive
const GROUP = sidebarGroupPrimitive as unknown as Primitive
const ITEM = sidebarMenuItemPrimitive as unknown as Primitive
const rootNames = (slot: string) => nameOf(ROOT.name)(slot)
const groupNames = (slot: string) => nameOf(GROUP.name)(slot)
const itemNames = (slot: string) => nameOf(ITEM.name)(slot)

const GROUP_SLOTS: Record<string, string> = {
  group: 'root',
  groupLabel: 'label',
  groupTrigger: 'trigger',
  groupContent: 'content',
  groupAction: 'action',
}
const ITEM_SLOTS: Record<string, string> = {
  menuItem: 'root',
  menuButton: 'button',
  menuLabel: 'label',
  menuBadge: 'badge',
  menuAction: 'action',
  submenuTrigger: 'submenuTrigger',
  submenu: 'submenu',
}

const names = (slot: string) =>
  slot in GROUP_SLOTS
    ? groupNames(GROUP_SLOTS[slot])
    : slot in ITEM_SLOTS
      ? itemNames(ITEM_SLOTS[slot])
      : rootNames(slot)

const tags: Record<string, string> = {
  ...sidebarTags,
  ...Object.fromEntries(
    Object.entries(GROUP_SLOTS).map(([key, slot]) => [key, (sidebarGroupTags as never)[slot]]),
  ),
  ...Object.fromEntries(
    Object.entries(ITEM_SLOTS).map(([key, slot]) => [key, (sidebarMenuItemTags as never)[slot]]),
  ),
}

/** The tree of `sidebarTree`: a Group with an active item and an open submenu, as the author writes it. */
function sidebar(): WebBuilder {
  return {
    tags,
    nameOf: names,
    authored: [
      ...optionNames(ROOT),
      ...optionNames(GROUP),
      ...optionNames(ITEM),
      ...slotPropNames(ROOT),
      ...slotPropNames(ITEM),
    ],
    properties: (props) => ({ [names('root')]: authoredOf(ROOT, props).properties }),
    markup(props) {
      const instance = serverInstance(ROOT, props)
      const at = partOf(instance, rootNames, sidebarTags)
      const group = serverInstance(GROUP, { sidebar: instance })
      const inGroup = partOf(group, groupNames, sidebarGroupTags)
      const items: ReturnType<typeof serverInstance>[] = []
      const item = (options: Record<string, unknown>) => {
        const own = serverInstance(ITEM, { sidebar: instance, ...options })
        items.push(own)
        return partOf(own, itemNames, sidebarMenuItemTags)
      }
      const home = item({})
      const settings = item({ defaultOpen: true })
      const profile = item({})
      const menu = (inner: string) => at('menu', {}, inner)
      const html = at(
        'root',
        {},
        at('trigger', {}, 'Toggle') +
          at(
            'panel',
            {},
            at('header', {}, 'Acme') +
              at(
                'content',
                {},
                at(
                  'nav',
                  {},
                  inGroup(
                    'root',
                    {},
                    inGroup('label', {}, 'Platform') +
                      inGroup('trigger', {}, 'Toggle') +
                      inGroup('action', {}, 'Add') +
                      inGroup(
                        'content',
                        {},
                        menu(
                          home(
                            'root',
                            {},
                            home(
                              'button',
                              { active: true },
                              home('label', {}, 'Home'),
                              ' href="#home"',
                            ) +
                              home('badge', {}, '3') +
                              home('action', {}, 'More'),
                          ) +
                            settings(
                              'root',
                              {},
                              settings('submenuTrigger', {}, settings('label', {}, 'Settings')) +
                                settings(
                                  'submenu',
                                  {},
                                  menu(
                                    profile(
                                      'root',
                                      {},
                                      profile(
                                        'button',
                                        {},
                                        profile('label', {}, 'Profile'),
                                        ' href="#profile"',
                                      ),
                                    ),
                                  ),
                                ),
                            ),
                        ),
                      ),
                  ),
                ).replace(/^(<[^ >]+)/, '$1 aria-label="Main"'),
              ) +
              at('footer', {}, 'Account') +
              at('close', {}, 'Close'),
          ) +
          at('resizeHandle', {}) +
          at('swipeArea', {}),
      ).replace(/^(<[^ >]+)/, `$1 ${authoredOf(ROOT, props).attributes}`.trimEnd())
      for (const own of items) own.destroy()
      group.destroy()
      instance.destroy()
      return html
    },
  }
}

export const sidebarBuilders = (): Record<string, WebBuilder> => ({ sidebar: sidebar() })
