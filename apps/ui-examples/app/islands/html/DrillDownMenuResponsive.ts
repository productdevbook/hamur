import { webIsland } from '../../web-island'
import source from './DrillDownMenuResponsive.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/drawer': () => import('@hamur/ui-web/drawer'),
  '@hamur/ui-web/drill-down-menu': () => import('@hamur/ui-web/drill-down-menu'),
  '@hamur/ui-web/navigation-menu': () => import('@hamur/ui-web/navigation-menu'),
})
