import { webIsland } from '../../web-island'
import source from './SortableList.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/sortable-list': () => import('@hamur/ui-web/sortable-list'),
})
