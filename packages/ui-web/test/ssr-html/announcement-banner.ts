import type { Primitive } from '@hamur/ui-core/primitive/index'
import {
  announcementBannerItemPrimitive,
  announcementBannerItemTags,
  announcementBannerPrimitive,
  announcementBannerSamples,
  announcementBannerTags,
} from '@hamur/ui-dom/announcement-banner'
import { getAnnouncementBannerPrehydrationScript } from '@hamur/ui-dom/announcement-banner-prehydration'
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
import '../../src/announcement-banner/index'

const ROOT = announcementBannerPrimitive as unknown as Primitive
const ITEM = announcementBannerItemPrimitive as unknown as Primitive
const rootNames = (slot: string) => nameOf(ROOT.name)(slot)
const ITEM_SLOTS: Record<string, string> = { item: 'root', close: 'close' }
const itemNames = (slot: string) => (slot === 'root' ? rootNames('item') : rootNames(slot))

const tags: Record<string, string> = {
  ...announcementBannerTags,
  ...Object.fromEntries(
    Object.entries(ITEM_SLOTS).map(([key, slot]) => [
      key,
      (announcementBannerItemTags as never)[slot],
    ]),
  ),
}

/** The tree of `announcementBannerTree`: an outage and a release, each with its Close. */
function announcementBanner(): WebBuilder {
  return {
    tags,
    nameOf: rootNames,
    authored: [...optionNames(ROOT), ...optionNames(ITEM), ...slotPropNames(ITEM)],
    properties: (props) => ({
      [rootNames('root')]: {
        items: announcementBannerSamples.items[0],
        ...authoredOf(ROOT, props).properties,
      },
    }),
    markup(props) {
      const options = { items: announcementBannerSamples.items[0], ...props }
      const instance = serverInstance(ROOT, options)
      const at = partOf(instance, rootNames, announcementBannerTags)
      const items: ReturnType<typeof serverInstance>[] = []
      const message = (value: string, text: string) => {
        const own = serverInstance(ITEM, { root: instance, value })
        items.push(own)
        const inItem = partOf(own, itemNames, announcementBannerItemTags)
        return inItem('root', {}, text + inItem('close', {}, 'x')).replace(
          /^<[^ >]+/,
          `$& value="${value}"`,
        )
      }
      const script = getAnnouncementBannerPrehydrationScript(options as never)
      const html = element(
        rootNames('root'),
        tags.root,
        attributesOf(instance, 'root'),
        at('status', {}) +
          at(
            'region',
            {},
            message('outage', 'Uploads are failing.') + message('release', 'Version 4 is out.'),
          ) +
          (script ? `<script>${script}</script>` : ''),
        authoredOf(ROOT, props).attributes,
      )
      for (const each of items) each.destroy()
      instance.destroy()
      return html
    },
  }
}

export const announcementBannerBuilders = (): Record<string, WebBuilder> => ({
  'announcement-banner': announcementBanner(),
})
