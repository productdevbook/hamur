import { webIsland } from '../../web-island'
import source from './SegmentGroup.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/segment-group': () => import('@hamur/ui-web/segment-group'),
})
