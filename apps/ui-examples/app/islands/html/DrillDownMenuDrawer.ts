import { webIsland } from '../../web-island'
import source from './DrillDownMenuDrawer.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/drawer': () => import('@hamur/ui-web/drawer'),
  '@hamur/ui-web/drill-down-menu': () => import('@hamur/ui-web/drill-down-menu'),
})
