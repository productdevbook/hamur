export * as AnnouncementBanner from './index.parts'

export type * from './root/AnnouncementBannerRoot'
export type * from './item/AnnouncementBannerItem'
export type {
  AnnouncementBannerItem as AnnouncementBannerMessage,
  AnnouncementBannerLabels,
  AnnouncementBannerStorage,
} from '@hamur/ui-core'
export type {
  AnnouncementBannerActions,
  AnnouncementBannerFinalFocus,
} from '@hamur/ui-dom/announcement-banner'
export { readAnnouncementBannerStorage } from '@hamur/ui-core'
