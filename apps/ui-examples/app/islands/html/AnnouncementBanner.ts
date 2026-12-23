import { webIsland } from '../../web-island'
import source from './AnnouncementBanner.html?raw'

const PREHYDRATION = /<!-- prehydration:[\s\S]*?-->/

const markup =
  typeof document === 'undefined'
    ? source.replace(
        PREHYDRATION,
        `<script>${(await import('@hamur/ui-web/server')).getAnnouncementBannerPrehydrationScript({
          items: [{ value: 'autumn-menu' }, { value: 'sunday-pause', priority: 1 }],
          storageKey: 'announcement-banner-example',
        })}</script>`,
      )
    : source

export default await webIsland(markup, {
  '@hamur/ui-web/announcement-banner': () => import('@hamur/ui-web/announcement-banner'),
})
