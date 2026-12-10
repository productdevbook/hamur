import { webIsland } from '../../web-island'
import source from './LiveAnnouncer.html?raw'

export default webIsland(source, {
  '@hamur/ui-web/live-announcer': () => import('@hamur/ui-web/live-announcer'),
})
