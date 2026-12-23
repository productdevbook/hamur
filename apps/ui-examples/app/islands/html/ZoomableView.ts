import { webIsland } from '../../web-island'
import source from './ZoomableView.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/zoomable-view': () => import('@hamur/ui-web/zoomable-view'),
})
