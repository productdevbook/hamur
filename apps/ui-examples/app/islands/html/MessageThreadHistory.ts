import { webIsland } from '../../web-island'
import source from './MessageThreadHistory.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/infinite-scroll': () => import('@hamur/ui-web/infinite-scroll'),
  '@hamur/ui-web/message-thread': () => import('@hamur/ui-web/message-thread'),
})
