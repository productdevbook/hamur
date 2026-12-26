import { afterEach, describe } from 'vitest'
import { AnnouncementBanner } from '../../svelte/announcement-banner'
import { announcementBannerClassName } from '../../styles/announcement-banner.ts'
import { itRendersParts } from './parts.ts'
import { unmountAll } from './mount.ts'

afterEach(unmountAll)

describe('AnnouncementBanner', () => {
  itRendersParts([
    {
      name: 'AnnouncementBanner',
      Component: AnnouncementBanner,
      props: { items: [] },
      slot: 'announcement-banner',
      tag: 'div',
      className: announcementBannerClassName,
    },
  ])
})
