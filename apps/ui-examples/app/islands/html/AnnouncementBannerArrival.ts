import { webIsland } from '../../web-island'
import source from './AnnouncementBannerArrival.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/announcement-banner': () => import('@hamur/ui-web/announcement-banner'),
})
