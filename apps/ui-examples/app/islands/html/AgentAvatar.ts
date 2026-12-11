import { webIsland } from '../../web-island'
import source from './AgentAvatar.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/agent-avatar': () => import('@hamur/ui-web/agent-avatar'),
})
