import { webIsland } from '../../web-island'
import source from './ToolbarVertical.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/toolbar': () => import('@hamur/ui-web/toolbar'),
})
