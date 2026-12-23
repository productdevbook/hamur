import { webIsland } from '../../web-island'
import source from './LinkCardRouter.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/link-card': () => import('@hamur/ui-web/link-card'),
})
