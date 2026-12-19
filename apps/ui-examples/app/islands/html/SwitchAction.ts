import { webIsland } from '../../web-island'
import source from './SwitchAction.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/switch': () => import('@hamur/ui-web/switch'),
})
