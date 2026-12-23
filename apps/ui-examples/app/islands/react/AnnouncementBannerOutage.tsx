import { useState } from 'react'
import { AnnouncementBanner } from '@hamur/ui-react/announcement-banner'
import { Sticky } from '@hamur/ui-react/sticky'
import { play } from './_play'

const OUTAGE = { value: 'card-outage', priority: 1, dismissible: false }
const WORKSHOP = { value: 'workshop' }

function Cross() {
  return (
    <svg className="announcement-banner-svg" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  )
}

export default function AnnouncementBannerOutageExample() {
  const [down, setDown] = useState(true)
  return (
    <div
      className="announcement-banner-frame"
      role="region"
      aria-label="Pinned announcement example"
      tabIndex={0}
    >
      <Sticky className="announcement-banner-layer">
        <AnnouncementBanner.Root
          className="announcement-banner"
          items={down ? [OUTAGE, WORKSHOP] : [WORKSHOP]}
          storageKey="announcement-banner-outage-example"
          {...play('Root')}
        >
          <AnnouncementBanner.Status {...play('Status')} />
          <AnnouncementBanner.Region className="announcement-banner-region" {...play('Region')}>
            {down && (
              <AnnouncementBanner.Item
                className="announcement-banner-item"
                value="card-outage"
                {...play('Item')}
              >
                <p className="announcement-banner-text">Card payments are failing. Pay in cash.</p>
              </AnnouncementBanner.Item>
            )}
            <AnnouncementBanner.Item
              className="announcement-banner-item"
              value="workshop"
              {...play('Item')}
            >
              <p className="announcement-banner-text">A bread workshop opens in May.</p>
              <AnnouncementBanner.Close className="announcement-banner-close" {...play('Close')}>
                <Cross />
              </AnnouncementBanner.Close>
            </AnnouncementBanner.Item>
          </AnnouncementBanner.Region>
        </AnnouncementBanner.Root>
      </Sticky>
      <Sticky className="announcement-banner-header announcement-banner-pinned" render={<header />}>
        <strong>Bakery</strong>
      </Sticky>
      <div className="announcement-banner-body">
        <p className="announcement-banner-note">
          Scroll this frame: the banner and the header stack. The outage has no Close.
        </p>
        <button type="button" className="announcement-banner-button" onClick={() => setDown(!down)}>
          {down ? 'Resolve the outage' : 'Report the outage again'}
        </button>
        <p className="announcement-banner-note">Orders leave the bakery before seven.</p>
        <p className="announcement-banner-note">Each loaf rests overnight.</p>
        <p className="announcement-banner-note">The rye keeps for a week in a paper bag.</p>
        <p className="announcement-banner-note">Buns are best the day they are made.</p>
        <p className="announcement-banner-note">Flour comes from a mill two towns away.</p>
        <p className="announcement-banner-note">Leftover bread becomes crumbs, never waste.</p>
      </div>
    </div>
  )
}
