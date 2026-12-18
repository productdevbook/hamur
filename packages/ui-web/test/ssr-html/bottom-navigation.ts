import type { Primitive } from '@hamur/ui-core/primitive/index'
import {
  bottomNavigationItemPrimitive,
  bottomNavigationItemTags,
  bottomNavigationPrimitive,
  bottomNavigationTags,
} from '@hamur/ui-dom/bottom-navigation'
import {
  attributesOf,
  authoredOf,
  element,
  nameOf,
  optionNames,
  partOf,
  serverInstance,
  slotPropNames,
} from './builders'
import type { WebBuilder } from './builders'
import '../../src/bottom-navigation/index'

const ROOT = bottomNavigationPrimitive as unknown as Primitive
const ITEM = bottomNavigationItemPrimitive as unknown as Primitive
const rootNames = (slot: string) => nameOf(ROOT.name)(slot)
// An Item's parts are named as the Root's: `<hamur-bottom-navigation-link>`.
const itemNames = (slot: string) => (slot === 'root' ? rootNames('item') : rootNames(slot))

const ITEM_SLOTS: Record<string, string> = {
  item: 'root',
  link: 'link',
  icon: 'icon',
  label: 'label',
  badge: 'badge',
}

const names = (slot: string) => (slot in ITEM_SLOTS ? itemNames(ITEM_SLOTS[slot]) : rootNames(slot))

const tags: Record<string, string> = {
  ...bottomNavigationTags,
  ...Object.fromEntries(
    Object.entries(ITEM_SLOTS).map(([key, slot]) => [
      key,
      (bottomNavigationItemTags as never)[slot],
    ]),
  ),
}

/** The tree of `bottomNavigationTree`: Home active, Inbox with a Badge, and Profile. */
function bottomNavigation(): WebBuilder {
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(ROOT), ...slotPropNames(ITEM)],
    properties: (props) => ({ [names('root')]: authoredOf(ROOT, props).properties }),
    markup(props) {
      const instance = serverInstance(ROOT, props)
      const at = partOf(instance, rootNames, bottomNavigationTags)
      const items: ReturnType<typeof serverInstance>[] = []
      const destination = (href: string, label: string, active: boolean, badge?: string) => {
        const own = serverInstance(ITEM, {})
        items.push(own)
        const inItem = partOf(own, itemNames, bottomNavigationItemTags)
        const named = (slot: string, text: string) =>
          inItem(slot, {}, text).replace(/^(<[^ >]+)/, `$1 id="${names(slot)}-${items.length}"`)
        return inItem(
          'root',
          {},
          inItem(
            'link',
            active ? { active } : {},
            inItem('icon', {}, '*') + named('label', label) + (badge ? named('badge', badge) : ''),
            ` href="${href}"`,
          ),
        )
      }
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        at(
          'list',
          {},
          destination('#home', 'Home', true) +
            destination('#inbox', 'Inbox', false, '3') +
            destination('#profile', 'Profile', false),
        ),
        [authoredOf(ROOT, props).attributes, 'aria-label="Main"'].filter(Boolean).join(' '),
      )
      for (const each of items) each.destroy()
      instance.destroy()
      return html
    },
  }
}

export const bottomNavigationBuilders = (): Record<string, WebBuilder> => ({
  'bottom-navigation': bottomNavigation(),
})
