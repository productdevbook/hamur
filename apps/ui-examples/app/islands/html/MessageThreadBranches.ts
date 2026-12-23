import { webIsland } from '../../web-island'
import source from './MessageThreadBranches.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/message-thread': () => import('@hamur/ui-web/message-thread'),
})
