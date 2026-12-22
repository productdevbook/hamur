import { webIsland } from '../../web-island'
import source from './StickyBackToTop.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/sticky': () => import('@hamur/ui-web/sticky'),
})
