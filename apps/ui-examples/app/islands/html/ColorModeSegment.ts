import { webIsland } from '../../web-island'
import source from './ColorModeSegment.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/color-mode': () => import('@hamur/ui-web/color-mode'),
  '@hamur/ui-web/segment-group': () => import('@hamur/ui-web/segment-group'),
})
