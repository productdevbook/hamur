import { webIsland } from '../../web-island'
import source from './LoadingOverlayRefresh.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/loading-overlay': () => import('@hamur/ui-web/loading-overlay'),
})
