import { webIsland } from '../../web-island'
import source from './ListDetailRouter.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/list-detail': () => import('@hamur/ui-web/list-detail'),
})
