import { webIsland } from '../../web-island'
import source from './FloatingPanel.html?raw'

export default webIsland(source, {
  '@hamur/ui-web/floating-panel': () => import('@hamur/ui-web/floating-panel'),
})
