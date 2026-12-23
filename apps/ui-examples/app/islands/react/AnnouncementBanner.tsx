import { useRef } from 'react'
import { AnnouncementBanner } from '@hamur/ui-react/announcement-banner'
import type { AnnouncementBannerActions } from '@hamur/ui-react/announcement-banner'
import { play } from './_play'

const ITEMS = [{ value: 'autumn-menu' }, { value: 'sunday-pause', priority: 1 }]

function Cross() {
  return (
    <svg className="announcement-banner-svg" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  )
}

export default function AnnouncementBannerExample() {
  const bannerActions = useRef<AnnouncementBannerActions | null>(null)
  return (
    <div className="announcement-banner-page">
      <AnnouncementBanner.Root
        className="announcement-banner"
        items={ITEMS}
        storageKey="announcement-banner-example"
        actionsRef={bannerActions}
        {...play('Root')}
      >
        <AnnouncementBanner.Status {...play('Status')} />
        <AnnouncementBanner.Region className="announcement-banner-region" {...play('Region')}>
          <AnnouncementBanner.Item
            className="announcement-banner-item"
            value="autumn-menu"
            {...play('Item')}
          >
            <p className="announcement-banner-text">The autumn menu is here.</p>
            <AnnouncementBanner.Close className="announcement-banner-close" {...play('Close')}>
              <Cross />
            </AnnouncementBanner.Close>
          </AnnouncementBanner.Item>
          <AnnouncementBanner.Item
            className="announcement-banner-item"
            value="sunday-pause"
            {...play('Item')}
          >
            <p className="announcement-banner-text">
              Orders pause on Sunday night. <a href="#announcement-banner-hours">Opening hours</a>
            </p>
            <AnnouncementBanner.Close className="announcement-banner-close" {...play('Close')}>
              <Cross />
            </AnnouncementBanner.Close>
          </AnnouncementBanner.Item>
        </AnnouncementBanner.Region>
      </AnnouncementBanner.Root>
      <header className="announcement-banner-header">
        <strong>Bakery</strong>
      </header>
      <div className="announcement-banner-body">
        <p id="announcement-banner-hours" className="announcement-banner-note">
          Open every day from seven. A dismissed message stays dismissed after a reload.
        </p>
        <button
          type="button"
          className="announcement-banner-button"
          onClick={() => bannerActions.current?.reset()}
        >
          Show the messages again
        </button>
      </div>
    </div>
  )
}
