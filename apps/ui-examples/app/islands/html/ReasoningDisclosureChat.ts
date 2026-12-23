import { webIsland } from '../../web-island'
import source from './ReasoningDisclosureChat.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/log': () => import('@hamur/ui-web/log'),
  '@hamur/ui-web/reasoning-disclosure': () => import('@hamur/ui-web/reasoning-disclosure'),
})
