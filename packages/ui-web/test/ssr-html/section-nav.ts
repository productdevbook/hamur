import type { Primitive } from '@hamur/ui-core/primitive/index'
import {
  sectionNavItemPrimitive,
  sectionNavItemTags,
  sectionNavPrimitive,
  sectionNavTags,
} from '@hamur/ui-dom/section-nav'
import { getSectionNavPrehydrationScript } from '@hamur/ui-dom/section-nav-prehydration'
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
import '../../src/section-nav/index'

const ROOT = sectionNavPrimitive as unknown as Primitive
const ITEM = sectionNavItemPrimitive as unknown as Primitive
const rootNames = (slot: string) => nameOf(ROOT.name)(slot)
// An Item's parts are named as the Root's: `<hamur-section-nav-link>`.
const itemNames = (slot: string) => (slot === 'root' ? rootNames('item') : rootNames(slot))
const names = (slot: string) =>
  slot === 'item' ? itemNames('root') : slot === 'link' ? itemNames('link') : rootNames(slot)

const tags: Record<string, string> = {
  ...sectionNavTags,
  item: sectionNavItemTags.root,
  link: sectionNavItemTags.link,
}

/** The tree of `sectionNavTree`: Code active, Issues with its count, and Settings. */
function sectionNav(): WebBuilder {
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(ROOT), ...slotPropNames(ITEM)],
    properties: (props) => ({ [names('root')]: authoredOf(ROOT, props).properties }),
    markup({ prehydrate, ...props }) {
      const instance = serverInstance(ROOT, props)
      const at = partOf(instance, rootNames, sectionNavTags)
      const items: ReturnType<typeof serverInstance>[] = []
      const section = (href: string, text: string, active: boolean) => {
        const own = serverInstance(ITEM, {})
        items.push(own)
        const inItem = partOf(own, itemNames, sectionNavItemTags)
        return inItem('root', {}, inItem('link', active ? { active } : {}, text, ` href="${href}"`))
      }
      const script = prehydrate
        ? `<script>${getSectionNavPrehydrationScript(props as { scrollActiveIntoView?: boolean })}</script>`
        : ''
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        at(
          'list',
          {},
          section('#code', 'Code', true) +
            section('#issues', 'Issues 12', false) +
            section('#settings', 'Settings', false) +
            at('indicator', {}) +
            script,
        ),
        [authoredOf(ROOT, props).attributes, 'aria-label="Repository"'].filter(Boolean).join(' '),
      )
      for (const each of items) each.destroy()
      instance.destroy()
      return html
    },
  }
}

export const sectionNavBuilders = (): Record<string, WebBuilder> => ({
  'section-nav': sectionNav(),
})
