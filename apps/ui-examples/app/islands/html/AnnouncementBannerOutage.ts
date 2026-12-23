import { webIsland } from '../../web-island'
import source from './AnnouncementBannerOutage.html?raw'

const PREHYDRATION = /<!-- prehydration:[\s\S]*?-->/

const markup =
  typeof document === 'undefined'
    ? source.replace(
        PREHYDRATION,
        `<script>${(await import('@hamur/ui-web/server')).getAnnouncementBannerPrehydrationScript({
          items: [{ value: 'card-outage', priority: 1, dismissible: false }, { value: 'workshop' }],
          storageKey: 'announcement-banner-outage-example',
        })}</script>`,
      )
    : source

export default await webIsland(markup, {
  '@hamur/ui-web/announcement-banner': () => import('@hamur/ui-web/announcement-banner'),
  '@hamur/ui-web/sticky': () => import('@hamur/ui-web/sticky'),
})
