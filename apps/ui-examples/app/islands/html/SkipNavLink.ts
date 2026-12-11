import { webIsland } from '../../web-island'
import source from './SkipNavLink.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/skip-nav-link': () => import('@hamur/ui-web/skip-nav-link'),
})
