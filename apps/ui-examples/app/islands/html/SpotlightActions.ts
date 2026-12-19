import { webIsland } from '../../web-island'
import source from './SpotlightActions.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/spotlight': () => import('@hamur/ui-web/spotlight'),
})
