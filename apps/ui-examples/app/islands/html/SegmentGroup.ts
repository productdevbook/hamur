import { webIsland } from '../../web-island'
import source from './SegmentGroup.html?raw'

export default webIsland(source, {
  '@hamur/ui-web/segment-group': () => import('@hamur/ui-web/segment-group'),
})
