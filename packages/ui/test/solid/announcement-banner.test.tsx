import { afterEach, describe } from 'vitest'
import { AnnouncementBanner } from '../../solid/announcement-banner.tsx'
import { announcementBannerClassName } from '../../styles/announcement-banner.ts'
import { itRendersParts } from './parts.tsx'
import { cleanup } from './render.tsx'

afterEach(cleanup)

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
