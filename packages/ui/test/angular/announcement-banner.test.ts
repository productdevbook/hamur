import { afterEach, describe } from 'vitest'
import { AnnouncementBanner } from '../../angular/announcement-banner/announcement-banner.ts'
import { announcementBannerClassName } from '../../styles/announcement-banner.ts'
import { itRendersParts } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

describe('AnnouncementBanner', () => {
  itRendersParts([
    {
      name: 'AnnouncementBanner',
      imports: [AnnouncementBanner],
      template: `<div uiAnnouncementBanner [items]="[]" class="mt-7"></div>`,
      slot: 'announcement-banner',
      tag: 'div',
      className: announcementBannerClassName,
    },
  ])
})
