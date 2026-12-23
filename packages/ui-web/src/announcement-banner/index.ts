import {
  announcementBannerItemPrimitive,
  announcementBannerItemTags,
  announcementBannerPrimitive,
  announcementBannerTags,
} from '@hamur/ui-dom/announcement-banner'
import type { AnnouncementBannerItemView } from '@hamur/ui-dom/announcement-banner'
import { instanceOf, provideInstance } from '../internals/composite'
import { defineParts } from '../internals/primitive'

export { readAnnouncementBannerStorage } from '@hamur/ui-core'

type Attrs = Record<string, string | undefined>

/** `items` is a property a script sets after the upgrade: until then the server's `hidden` stays. */
const keepHidden = (attrs: Attrs, root: object | undefined, target: Element): Attrs =>
  (root as { items?: unknown } | undefined)?.items || !target.hasAttribute('hidden')
    ? attrs
    : { ...attrs, hidden: '' }

// The root is defined first: an item reads its root's instance when it upgrades.
const root = defineParts(announcementBannerPrimitive, announcementBannerTags, {
  parts: {
    root: { bind: (_, instance, { host }) => provideInstance(host, instance) },
    region: {
      attrs: (attrs, instance, target) =>
        keepHidden({ ...attrs, role: 'region' }, instance.options, target),
    },
  },
})
const item = defineParts(announcementBannerItemPrimitive, announcementBannerItemTags, {
  names: { root: 'hamur-announcement-banner-item', parts: 'hamur-announcement-banner' },
  parts: {
    root: {
      options: (host) => ({ root: instanceOf(host, 'announcement-banner') }),
      attrs: (attrs, { state }, target) =>
        keepHidden(attrs, (state as AnnouncementBannerItemView).root?.options, target),
    },
  },
})

/**
 * The strip that shows one announcement at a time: `<hamur-announcement-banner>` and its parts. Set
 * `items` as a property of the Root.
 */
export const AnnouncementBanner = {
  Root: root.Root,
  Region: root.Region,
  Status: root.Status,
  Item: item.Root,
  Close: item.Close,
}
