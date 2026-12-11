import { webIsland } from '../../web-island'
import source from './JsonTreeView.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/json-tree-view': () => import('@hamur/ui-web/json-tree-view'),
})
