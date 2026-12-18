import { webIsland } from '../../web-island'
import source from './MenubarCheckboxItems.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/menu': () => import('@hamur/ui-web/menu'),
  '@hamur/ui-web/menubar': () => import('@hamur/ui-web/menubar'),
})
