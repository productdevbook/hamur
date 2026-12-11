import { webIsland } from '../../web-island'
import source from './TransferList.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/transfer-list': () => import('@hamur/ui-web/transfer-list'),
})
