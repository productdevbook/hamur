import {
  AnnouncementBannerClose,
  AnnouncementBannerItem,
  AnnouncementBannerRegion,
  AnnouncementBannerRoot,
  AnnouncementBannerStatus,
} from '../../../../src/announcement-banner'
import type { PartDef } from '../../renderer'

export const AnnouncementBanner = {
  Root: {
    kind: 'part',
    directive: AnnouncementBannerRoot,
    tag: 'div',
    outputs: {
      onDismissedChange: ['dismissedChange', (event) => [event.dismissed, event.details]],
    },
  } satisfies PartDef,
  Region: {
    kind: 'part',
    directive: AnnouncementBannerRegion,
    tag: 'section',
    outputs: {},
  } satisfies PartDef,
  Status: {
    kind: 'part',
    directive: AnnouncementBannerStatus,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Item: {
    kind: 'part',
    directive: AnnouncementBannerItem,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Close: {
    kind: 'part',
    directive: AnnouncementBannerClose,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
}
