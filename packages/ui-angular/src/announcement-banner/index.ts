import { AnnouncementBannerClose, AnnouncementBannerItem } from './item'
import { AnnouncementBannerRegion, AnnouncementBannerRoot, AnnouncementBannerStatus } from './parts'

export {
  AnnouncementBannerClose,
  AnnouncementBannerItem,
  AnnouncementBannerRegion,
  AnnouncementBannerRoot,
  AnnouncementBannerStatus,
}
export type {
  AnnouncementBannerRegionState,
  AnnouncementBannerRootState,
  AnnouncementBannerStatusState,
} from './parts'
export type { AnnouncementBannerCloseState, AnnouncementBannerItemState } from './item'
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

/** Every part of the announcement banner, for `imports: [AnnouncementBanner]`. */
export const AnnouncementBanner = [
  AnnouncementBannerRoot,
  AnnouncementBannerRegion,
  AnnouncementBannerStatus,
  AnnouncementBannerItem,
  AnnouncementBannerClose,
] as const
