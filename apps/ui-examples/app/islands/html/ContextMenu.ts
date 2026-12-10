import { webIsland } from '../../web-island'
import source from './ContextMenu.html?raw'

export default webIsland(source, {
  '@hamur/ui-web/context-menu': () => import('@hamur/ui-web/context-menu'),
})
