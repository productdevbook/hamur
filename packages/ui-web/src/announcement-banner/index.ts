import {
  announcementBannerItemPrimitive,
  announcementBannerItemTags,
  announcementBannerPrimitive,
  announcementBannerTags,
} from '@hamur/ui-dom/announcement-banner'
import { instanceOf, provideInstance } from '../internals/composite'
import { defineParts } from '../internals/primitive'
import { tagRole } from '../internals/text'

export { readAnnouncementBannerStorage } from '@hamur/ui-core'

// The root is defined first: an item reads its root's instance when it upgrades.
const root = defineParts(announcementBannerPrimitive, announcementBannerTags, {
  parts: {
    root: { bind: (_, instance, { host }) => provideInstance(host, instance) },
    region: tagRole('region'),
  },
})
const item = defineParts(announcementBannerItemPrimitive, announcementBannerItemTags, {
  names: { root: 'hamur-announcement-banner-item', parts: 'hamur-announcement-banner' },
  parts: { root: { options: (host) => ({ root: instanceOf(host, 'announcement-banner') }) } },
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
