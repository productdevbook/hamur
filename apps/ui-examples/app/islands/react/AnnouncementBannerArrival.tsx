import { useRef, useState } from 'react'
import { AnnouncementBanner } from '@hamur/ui-react/announcement-banner'
import { play } from './_play'

const WELCOME = { value: 'welcome' }
const DELAY = { value: 'delay', priority: 1, announcement: 'Deliveries are running late today.' }

function Cross() {
  return (
    <svg className="announcement-banner-svg" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  )
}

export default function AnnouncementBannerArrivalExample() {
  const [late, setLate] = useState(false)
  const [dismissed, setDismissed] = useState<string[]>([])
  const publish = useRef<HTMLButtonElement>(null)
  return (
    <div className="announcement-banner-page">
      <AnnouncementBanner.Root
        className="announcement-banner"
        items={late ? [WELCOME, DELAY] : [WELCOME]}
        dismissed={dismissed}
        onDismissedChange={(next) => setDismissed([...next])}
        finalFocus={publish}
        {...play('Root')}
      >
        <AnnouncementBanner.Status {...play('Status')} />
        <AnnouncementBanner.Region className="announcement-banner-region" {...play('Region')}>
          <AnnouncementBanner.Item
            className="announcement-banner-item"
            value="welcome"
            {...play('Item')}
          >
            <p className="announcement-banner-text">We now deliver on Saturdays.</p>
            <AnnouncementBanner.Close className="announcement-banner-close" {...play('Close')}>
              <Cross />
            </AnnouncementBanner.Close>
          </AnnouncementBanner.Item>
          {late && (
            <AnnouncementBanner.Item
              className="announcement-banner-item"
              value="delay"
              {...play('Item')}
            >
              <p className="announcement-banner-text">Deliveries are running late today.</p>
              <AnnouncementBanner.Close className="announcement-banner-close" {...play('Close')}>
                <Cross />
              </AnnouncementBanner.Close>
            </AnnouncementBanner.Item>
          )}
        </AnnouncementBanner.Region>
      </AnnouncementBanner.Root>
      <div className="announcement-banner-body">
        <button
          ref={publish}
          type="button"
          className="announcement-banner-button"
          onClick={() => setLate(true)}
        >
          Publish a delay
        </button>
        <button
          type="button"
          className="announcement-banner-button"
          onClick={() => {
            setLate(false)
            setDismissed([])
          }}
        >
          Start over
        </button>
        <p className="announcement-banner-note">
          Dismissed: {dismissed.length ? dismissed.join(', ') : 'none'}
        </p>
      </div>
    </div>
  )
}
