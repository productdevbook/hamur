import { webIsland } from '../../web-island'
import source from './DrillDownMenu.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/drill-down-menu': () => import('@hamur/ui-web/drill-down-menu'),
})
