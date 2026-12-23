import { webIsland } from '../../web-island'
import source from './ReasoningDisclosure.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/reasoning-disclosure': () => import('@hamur/ui-web/reasoning-disclosure'),
})
