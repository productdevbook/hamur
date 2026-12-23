import { webIsland } from '../../web-island'
import source from './ListDetailSplitter.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/list-detail': () => import('@hamur/ui-web/list-detail'),
  '@hamur/ui-web/splitter': () => import('@hamur/ui-web/splitter'),
})
