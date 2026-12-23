import { webIsland } from '../../web-island'
import source from './ListDetail.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/list-detail': () => import('@hamur/ui-web/list-detail'),
})
