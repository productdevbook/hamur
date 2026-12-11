import { webIsland } from '../../web-island'
import source from './FloatingPanel.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/floating-panel': () => import('@hamur/ui-web/floating-panel'),
})
