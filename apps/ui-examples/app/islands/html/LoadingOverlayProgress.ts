import { webIsland } from '../../web-island'
import source from './LoadingOverlayProgress.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/loading-overlay': () => import('@hamur/ui-web/loading-overlay'),
  '@hamur/ui-web/progress': () => import('@hamur/ui-web/progress'),
})
