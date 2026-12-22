import { webIsland } from '../../web-island'
import source from './HeaderCompact.html?raw'

export default await webIsland(source, {
  '@hamur/ui-web/header': () => import('@hamur/ui-web/header'),
})
